'use strict';

/**
 * AI layer.
 *
 * - If an OpenAI-compatible API key is configured, messages are sent to the
 *   real model and the answer is returned with provider "openai:<model>".
 * - Otherwise a deterministic, data-driven rules engine answers questions about
 *   the user's own records. It is deliberately labelled "local" everywhere so
 *   it is never presented as an LLM answer.
 */

const { ApiError } = require('./util');

function money(cents, context) {
  const amount = (cents / 100) * (context.exchangeRate || 1);
  const currency = context.currency || 'USD';
  try {
    return new Intl.NumberFormat(context.locale || 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: currency === 'VND' || currency === 'JPY' || currency === 'KRW' ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function pct(part, total) {
  if (!total) return 0;
  return Math.round((part / total) * 100);
}

function buildSystemPrompt(settings, context) {
  const tone = {
    friendly: 'Warm, encouraging and plain-spoken.',
    professional: 'Professional, precise and businesslike.',
    concise: 'Extremely concise. Prefer short sentences and bullets.',
  }[settings.aiTone] || 'Friendly and helpful.';

  const detail = {
    brief: 'Answer in at most 3 short sentences.',
    balanced: 'Answer in 1-2 short paragraphs or a compact bullet list.',
    detailed: 'Give a structured answer with a few bullets and concrete numbers.',
  }[settings.aiDetail] || 'Be concise.';

  const language = settings.aiLanguage === 'vi'
    ? 'Reply in Vietnamese.'
    : settings.aiLanguage === 'en'
      ? 'Reply in English.'
      : 'Reply in the same language as the user.';

  return [
    'You are Smart Shopping Assistant, a personal shopping and budgeting copilot.',
    tone,
    detail,
    language,
    'Only use the data supplied below. Never invent prices, purchases or budgets.',
    'Amounts are stored in USD cents. Convert them with the provided exchange rate before quoting money.',
    'You can suggest practical next actions, but do not claim to have changed any data.',
    '',
    'USER DATA SNAPSHOT (JSON):',
    JSON.stringify(context),
  ].join('\n');
}

async function callUpstream({ config, settings, context, history, message }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), config.AI.timeoutMs);
  try {
    const response = await fetch(`${config.AI.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${config.AI.apiKey}`,
      },
      body: JSON.stringify({
        model: config.AI.model,
        temperature: 0.4,
        max_tokens: 700,
        messages: [
          { role: 'system', content: buildSystemPrompt(settings, context) },
          ...history.slice(-10).map((m) => ({ role: m.role, content: m.content })),
          { role: 'user', content: message },
        ],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const text = await response.text().catch(() => '');
      throw new ApiError(
        502,
        'AI_UPSTREAM',
        `AI provider returned ${response.status}.`,
        { status: response.status, body: text.slice(0, 300) }
      );
    }
    const payload = await response.json();
    const content = payload?.choices?.[0]?.message?.content;
    if (typeof content !== 'string' || !content.trim()) {
      throw new ApiError(502, 'AI_UPSTREAM', 'AI provider returned an empty answer.');
    }
    return { content: content.trim(), provider: `openai:${config.AI.model}` };
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error.name === 'AbortError') {
      throw new ApiError(504, 'AI_TIMEOUT', 'The AI provider timed out. Please try again.');
    }
    throw new ApiError(502, 'AI_UPSTREAM', 'Could not reach the AI provider.');
  } finally {
    clearTimeout(timer);
  }
}

function localAnswer({ message, settings, context }) {
  const lang = settings.aiLanguage === 'vi' || (settings.aiLanguage === 'auto' && settings.language === 'vi') ? 'vi' : 'en';
  const text = String(message || '').toLowerCase();
  const vi = lang === 'vi';
  const spent = context.budget.spentCents;
  const limit = context.budget.limitCents;
  const remaining = context.budget.remainingCents;
  const top = context.budget.categories[0];
  const activeLists = context.lists.active;
  const itemsToBuy = context.lists.itemsToBuy;
  const listEstimate = context.lists.estimatedCents;
  const savings = context.compare.potentialSavingsCents;
  const recent = context.history.recent;

  const has = (re) => re.test(text);
  const lines = [];
  let title = '';

  if (has(/budget|spend|spent|ngân sách|chi tiêu|tiêu bao nhiêu|còn lại/)) {
    title = vi ? 'Tổng quan ngân sách' : 'Budget snapshot';
    if (limit > 0) {
      lines.push(vi
        ? `Bạn đã chi ${money(spent, context)} trong tháng này trên tổng ngân sách ${money(limit, context)} (${pct(spent, limit)}%).`
        : `You have spent ${money(spent, context)} this month out of ${money(limit, context)} (${pct(spent, limit)}%).`);
      lines.push(remaining >= 0
        ? (vi ? `Bạn còn ${money(remaining, context)} có thể chi.` : `That leaves ${money(remaining, context)} available.`)
        : (vi ? `Bạn đang vượt ngân sách ${money(Math.abs(remaining), context)}.` : `You are ${money(Math.abs(remaining), context)} over budget.`));
    } else {
      lines.push(vi
        ? `Bạn đã chi ${money(spent, context)} trong tháng này. Hãy đặt hạn mức cho từng danh mục để theo dõi tốt hơn.`
        : `You have spent ${money(spent, context)} this month. Set category limits to track it more tightly.`);
    }
    if (top) {
      lines.push(vi
        ? `Danh mục lớn nhất là ${top.name} với ${money(top.spentCents, context)}.`
        : `Your biggest category is ${top.name} at ${money(top.spentCents, context)}.`);
    }
    if (context.budget.overBudget.length) {
      lines.push(vi
        ? `Vượt hạn mức: ${context.budget.overBudget.join(', ')}.`
        : `Over limit: ${context.budget.overBudget.join(', ')}.`);
    }
  } else if (has(/cheap|compare|price|store|rẻ|so sánh|giá|nơi nào/)) {
    title = vi ? 'So sánh giá' : 'Price comparison';
    if (context.compare.products.length === 0) {
      lines.push(vi
        ? 'Bạn chưa lưu sản phẩm nào để so sánh giá. Thêm sản phẩm và báo giá từ các cửa hàng trong mục So sánh giá.'
        : 'You have no saved products yet. Add a product and store quotes in Price Compare to get recommendations.');
    } else {
      for (const product of context.compare.products.slice(0, 3)) {
        lines.push(vi
          ? `${product.name}: rẻ nhất tại ${product.bestStore} — ${money(product.bestCents, context)} (tiết kiệm ${money(product.savingsCents, context)} so với nơi đắt nhất).`
          : `${product.name}: cheapest at ${product.bestStore} — ${money(product.bestCents, context)} (save ${money(product.savingsCents, context)} versus the highest quote).`);
      }
      lines.push(vi
        ? `Tổng tiết kiệm tiềm năng nếu mua tất cả tại nơi rẻ nhất: ${money(savings, context)}.`
        : `Potential savings if you buy everything at its cheapest store: ${money(savings, context)}.`);
    }
  } else if (has(/list|buy|shopping|mua|danh sách|đi chợ/)) {
    title = vi ? 'Danh sách mua sắm' : 'Shopping lists';
    lines.push(vi
      ? `Bạn có ${activeLists} danh sách đang hoạt động với ${itemsToBuy} món chưa mua.`
      : `You have ${activeLists} active list${activeLists === 1 ? '' : 's'} with ${itemsToBuy} item${itemsToBuy === 1 ? '' : 's'} left to buy.`);
    if (listEstimate > 0) {
      lines.push(vi
        ? `Ước tính giá trị các món còn lại: ${money(listEstimate, context)}.`
        : `Estimated value of the remaining items: ${money(listEstimate, context)}.`);
    }
    if (context.lists.highPriority.length) {
      lines.push(vi
        ? `Ưu tiên cao: ${context.lists.highPriority.join(', ')}.`
        : `High priority: ${context.lists.highPriority.join(', ')}.`);
    }
    if (context.lists.names.length) {
      lines.push(vi
        ? `Danh sách: ${context.lists.names.join(', ')}.`
        : `Lists: ${context.lists.names.join(', ')}.`);
    }
  } else if (has(/history|purchase|receipt|bought|lịch sử|đã mua|hóa đơn/)) {
    title = vi ? 'Lịch sử mua sắm' : 'Purchase history';
    lines.push(vi
      ? `Bạn có ${context.history.count} lần mua trong 90 ngày gần đây, tổng ${money(context.history.totalCents, context)}.`
      : `You have ${context.history.count} purchase${context.history.count === 1 ? '' : 's'} in the last 90 days, totalling ${money(context.history.totalCents, context)}.`);
    if (recent.length) {
      for (const purchase of recent.slice(0, 3)) {
        lines.push(vi
          ? `${purchase.listName} — ${purchase.store || 'không rõ cửa hàng'}, ${money(purchase.totalCents, context)} (${purchase.purchasedAt}).`
          : `${purchase.listName} — ${purchase.store || 'unknown store'}, ${money(purchase.totalCents, context)} (${purchase.purchasedAt}).`);
      }
    } else {
      lines.push(vi
        ? 'Chưa có lần mua nào được ghi lại. Hoàn tất một danh sách để tạo lịch sử.'
        : 'No purchases recorded yet. Complete a list to create history.');
    }
  } else if (has(/save|tip|reduce|cut|mẹo|tiết kiệm|giảm/)) {
    title = vi ? 'Gợi ý tiết kiệm' : 'Saving ideas';
    if (top && top.spentCents > 0) {
      lines.push(vi
        ? `Giảm 10% chi tiêu ${top.name} sẽ tiết kiệm khoảng ${money(Math.round(top.spentCents * 0.1), context)} mỗi tháng.`
        : `Cutting ${top.name} spending by 10% would save about ${money(Math.round(top.spentCents * 0.1), context)} a month.`);
    }
    if (savings > 0) {
      lines.push(vi
        ? `Mua tại cửa hàng rẻ nhất cho các sản phẩm đã lưu có thể tiết kiệm ${money(savings, context)}.`
        : `Buying your saved products at their cheapest store could save ${money(savings, context)}.`);
    }
    if (context.budget.overBudget.length) {
      lines.push(vi
        ? `Ưu tiên xử lý các danh mục vượt hạn mức: ${context.budget.overBudget.join(', ')}.`
        : `Prioritise the categories over their limit: ${context.budget.overBudget.join(', ')}.`);
    }
    lines.push(vi
      ? 'Đặt hạn mức theo tuần, dùng danh sách dùng chung và kiểm tra giá trước khi mua để tránh chi ngoài kế hoạch.'
      : 'Set weekly limits, shop from a shared list and check prices before checkout to avoid unplanned spending.');
  } else if (has(/hello|hi\b|hey|xin chào|chào/)) {
    title = vi ? 'Xin chào' : 'Hello';
    lines.push(vi
      ? 'Tôi là trợ lý mua sắm. Tôi có thể phân tích ngân sách, danh sách, lịch sử mua và so sánh giá từ dữ liệu của bạn.'
      : 'I am your shopping assistant. I can analyse your budget, lists, purchase history and price comparisons using your own data.');
    lines.push(vi
      ? 'Hãy hỏi: “Tháng này tôi đã chi bao nhiêu?” hoặc “Sản phẩm nào nên mua ở đâu?”.'
      : 'Try: “How much did I spend this month?” or “Where should I buy my saved products?”.');
  } else {
    title = vi ? 'Tôi có thể giúp gì' : 'Here is what I can do';
    lines.push(vi
      ? `Tôi đang đọc dữ liệu thật của bạn: ${activeLists} danh sách hoạt động, ${context.history.count} lần mua gần đây và ${context.compare.products.length} sản phẩm so sánh giá.`
      : `I am reading your real data: ${activeLists} active lists, ${context.history.count} recent purchases and ${context.compare.products.length} compared products.`);
    lines.push(vi
      ? 'Hỏi tôi về ngân sách, món cần mua, lịch sử mua, nơi có giá rẻ nhất hoặc mẹo tiết kiệm.'
      : 'Ask about your budget, what is left to buy, purchase history, the cheapest store, or saving ideas.');
    if (limit > 0) {
      lines.push(vi
        ? `Tháng này bạn đã dùng ${pct(spent, limit)}% ngân sách.`
        : `This month you have used ${pct(spent, limit)}% of your budget.`);
    }
  }

  let body = lines.join(' ');
  if (settings.aiTone === 'concise') {
    body = lines.slice(0, 2).join(' ');
  } else if (settings.aiTone === 'professional') {
    body = lines.join('\n');
  }
  return { content: `**${title}**\n\n${body}`, provider: 'local' };
}

async function generateAnswer({ config, settings, context, history, message }) {
  if (config.AI.apiKey) {
    try {
      return await callUpstream({ config, settings, context, history, message });
    } catch (error) {
      // Never lose the conversation because a provider is down: answer from
      // local data and clearly mark it as a fallback.
      const fallback = localAnswer({ message, settings, context });
      return {
        ...fallback,
        provider: 'local-fallback',
        warning: error.message || 'AI provider unavailable.',
      };
    }
  }
  return localAnswer({ message, settings, context });
}

module.exports = { generateAnswer, localAnswer, buildSystemPrompt, money };
