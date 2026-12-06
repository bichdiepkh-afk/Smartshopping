'use strict';

const config = require('./config');
const {
  ApiError,
  nowIso,
  todayDate,
  currentMonth,
  isMonth,
  isDate,
  monthRange,
  str,
  int,
  num,
  bool,
  oneOf,
  email: vEmail,
  password: vPassword,
  color: vColor,
  clamp,
  round2,
} = require('./util');
const {
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  sessionCookie,
  clearCookie,
} = require('./auth');
const { transaction, createDefaults, seedDemoData, shiftMonth } = require('./db');
const { generateAnswer, localAnswer } = require('./ai');

/* ------------------------------------------------------------------ */
/* Mapping helpers                                                     */
/* ------------------------------------------------------------------ */

function mapUser(row) {
  return {
    id: Number(row.id),
    email: row.email,
    name: row.name,
    isDemo: Number(row.is_demo) === 1,
    createdAt: row.created_at,
  };
}

function mapSettings(row) {
  return {
    language: row.language,
    currency: row.currency,
    exchangeRate: row.exchange_rate,
    regionalFormat: row.regional_format,
    theme: row.theme,
    density: row.density,
    aiTone: row.ai_tone,
    aiDetail: row.ai_detail,
    aiShareData: Number(row.ai_share_data) === 1,
    aiLanguage: row.ai_language,
    budgetAlerts: Number(row.budget_alerts) === 1,
    updatedAt: row.updated_at,
  };
}

function getSettingsRow(db, userId) {
  const row = db.prepare('SELECT * FROM settings WHERE user_id = ?').get(userId);
  if (!row) throw new ApiError(500, 'SETTINGS_MISSING', 'Settings are unavailable for this account.');
  return row;
}

function mapList(row) {
  return {
    id: Number(row.id),
    name: row.name,
    icon: row.icon,
    color: row.color,
    budgetCents: Number(row.budget_cents),
    status: row.status,
    note: row.note,
    itemCount: Number(row.item_count || 0),
    checkedCount: Number(row.checked_count || 0),
    estimatedCents: Math.round(Number(row.estimated_cents || 0)),
    checkedCents: Math.round(Number(row.checked_cents || 0)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapItem(row) {
  return {
    id: Number(row.id),
    listId: Number(row.list_id),
    name: row.name,
    category: row.category,
    qty: Number(row.qty),
    unit: row.unit,
    priceCents: Number(row.price_cents),
    store: row.store,
    note: row.note,
    priority: row.priority,
    checked: Number(row.checked) === 1,
    lineTotalCents: Math.round(Number(row.qty) * Number(row.price_cents)),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCategory(row, spentCents = 0) {
  const limit = Number(row.monthly_limit_cents);
  const spent = Number(spentCents);
  return {
    id: Number(row.id),
    name: row.name,
    icon: row.icon,
    color: row.color,
    limitCents: limit,
    spentCents: spent,
    remainingCents: limit - spent,
    percent: limit > 0 ? Math.round((spent / limit) * 100) : 0,
    overBudget: limit > 0 && spent > limit,
  };
}

function mapPurchase(row) {
  return {
    id: Number(row.id),
    listId: row.list_id === null ? null : Number(row.list_id),
    listName: row.list_name,
    store: row.store,
    currency: row.currency,
    exchangeRate: Number(row.exchange_rate),
    totalCents: Number(row.total_cents),
    itemCount: Number(row.item_count),
    note: row.note,
    purchasedAt: row.purchased_at,
    createdAt: row.created_at,
  };
}

function mapProduct(row, quotes) {
  const sorted = [...quotes].sort((a, b) => a.priceCents - b.priceCents);
  const best = sorted[0] || null;
  const worst = sorted[sorted.length - 1] || null;
  return {
    id: Number(row.id),
    name: row.name,
    category: row.category,
    unit: row.unit,
    note: row.note,
    createdAt: row.created_at,
    quotes: sorted,
    best: best ? { store: best.store, priceCents: best.priceCents } : null,
    worst: worst ? { store: worst.store, priceCents: worst.priceCents } : null,
    savingsCents: best && worst ? worst.priceCents - best.priceCents : 0,
    savingsPercent: best && worst && worst.priceCents > 0
      ? Math.round(((worst.priceCents - best.priceCents) / worst.priceCents) * 100)
      : 0,
  };
}

/* ------------------------------------------------------------------ */
/* Query helpers                                                       */
/* ------------------------------------------------------------------ */

function getListRow(db, userId, listId) {
  const id = int(listId, 'id', { min: 1 });
  const row = db.prepare(
    `SELECT l.*,
      (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id) AS item_count,
      (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id AND i.checked = 1) AS checked_count,
      (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id) AS estimated_cents,
      (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id AND i.checked = 1) AS checked_cents
     FROM lists l WHERE l.id = ? AND l.user_id = ?`
  ).get(id, userId);
  if (!row) throw new ApiError(404, 'LIST_NOT_FOUND', 'Shopping list not found.');
  return row;
}

function getItemRow(db, userId, itemId) {
  const id = int(itemId, 'id', { min: 1 });
  const row = db.prepare('SELECT * FROM items WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) throw new ApiError(404, 'ITEM_NOT_FOUND', 'Item not found.');
  return row;
}

function getPurchaseRow(db, userId, purchaseId) {
  const id = int(purchaseId, 'id', { min: 1 });
  const row = db.prepare('SELECT * FROM purchases WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) throw new ApiError(404, 'PURCHASE_NOT_FOUND', 'Purchase not found.');
  return row;
}

function getProductRow(db, userId, productId) {
  const id = int(productId, 'id', { min: 1 });
  const row = db.prepare('SELECT * FROM products WHERE id = ? AND user_id = ?').get(id, userId);
  if (!row) throw new ApiError(404, 'PRODUCT_NOT_FOUND', 'Product not found.');
  return row;
}

function ensureCategory(db, userId, name) {
  const clean = str(name, 'category', { max: 40 });
  const existing = db.prepare('SELECT id FROM categories WHERE user_id = ? AND name = ?').get(userId, clean);
  if (!existing) {
    const palette = ['#2563eb', '#16a34a', '#8b5cf6', '#f59e0b', '#f472b6', '#38bdf8'];
    const count = db.prepare('SELECT COUNT(*) AS n FROM categories WHERE user_id = ?').get(userId).n;
    db.prepare(
      `INSERT INTO categories (user_id, name, icon, color, monthly_limit_cents, created_at)
       VALUES (?, ?, 'tag', ?, 0, ?)`
    ).run(userId, clean, palette[Number(count) % palette.length], nowIso());
  }
  return clean;
}

function budgetSummary(db, userId, month) {
  const { start, end } = monthRange(month);
  const categoryRows = db.prepare(
    'SELECT * FROM categories WHERE user_id = ? ORDER BY monthly_limit_cents DESC, name ASC'
  ).all(userId);
  const spendRows = db.prepare(
    `SELECT category, COALESCE(SUM(amount_cents), 0) AS amount
     FROM expenses WHERE user_id = ? AND spent_at >= ? AND spent_at < ?
     GROUP BY category`
  ).all(userId, start, end);
  const spendMap = new Map(spendRows.map((row) => [row.category, Number(row.amount)]));

  const categories = categoryRows.map((row) => mapCategory(row, spendMap.get(row.name) || 0));
  const known = new Set(categoryRows.map((row) => row.name));
  const virtual = spendRows
    .filter((row) => !known.has(row.category))
    .map((row) => mapCategory(
      { id: 0, name: row.category, icon: 'tag', color: '#94a3b8', monthly_limit_cents: 0 },
      Number(row.amount)
    ));

  const all = [...categories, ...virtual];
  const totalLimitCents = categories.reduce((sum, category) => sum + category.limitCents, 0);
  const totalSpentCents = all.reduce((sum, category) => sum + category.spentCents, 0);
  const overBudget = all.filter((category) => category.overBudget).map((category) => category.name);
  const nearLimit = all
    .filter((category) => !category.overBudget && category.limitCents > 0 && category.percent >= 80)
    .map((category) => category.name);

  return {
    month,
    totalLimitCents,
    totalSpentCents,
    remainingCents: totalLimitCents - totalSpentCents,
    percent: totalLimitCents > 0 ? Math.round((totalSpentCents / totalLimitCents) * 100) : 0,
    categories: all,
    overBudget,
    nearLimit,
  };
}

function compareProducts(db, userId, query = '') {
  const params = [userId];
  let sql = 'SELECT * FROM products WHERE user_id = ?';
  if (query) {
    sql += ' AND (name LIKE ? OR category LIKE ?)';
    params.push(`%${query}%`, `%${query}%`);
  }
  sql += ' ORDER BY created_at DESC';
  const rows = db.prepare(sql).all(...params);
  const quotes = db.prepare('SELECT * FROM quotes WHERE user_id = ?').all(userId);
  const byProduct = new Map();
  for (const quote of quotes) {
    const key = Number(quote.product_id);
    if (!byProduct.has(key)) byProduct.set(key, []);
    byProduct.get(key).push({
      id: Number(quote.id),
      productId: key,
      store: quote.store,
      priceCents: Number(quote.price_cents),
      updatedAt: quote.updated_at,
    });
  }
  return rows.map((row) => mapProduct(row, byProduct.get(Number(row.id)) || []));
}

function buildAiContext(db, userId, settings) {
  const month = currentMonth();
  const budget = budgetSummary(db, userId, month);
  const { start, end } = monthRange(month);
  const activeLists = db.prepare(
    `SELECT l.id, l.name, l.budget_cents,
      (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id AND i.checked = 0) AS to_buy,
      (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id AND i.checked = 0) AS estimate
     FROM lists l WHERE l.user_id = ? AND l.status = 'active' ORDER BY l.updated_at DESC`
  ).all(userId);
  const highPriority = db.prepare(
    `SELECT i.name FROM items i JOIN lists l ON l.id = i.list_id
     WHERE i.user_id = ? AND i.checked = 0 AND i.priority = 'high' AND l.status = 'active'
     ORDER BY i.created_at DESC LIMIT 5`
  ).all(userId).map((row) => row.name);
  const compare = compareProducts(db, userId);
  const historyRow = db.prepare(
    `SELECT COUNT(*) AS count, COALESCE(SUM(total_cents), 0) AS total
     FROM purchases WHERE user_id = ? AND purchased_at >= ?`
  ).get(userId, new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10));
  const recent = db.prepare(
    'SELECT * FROM purchases WHERE user_id = ? ORDER BY purchased_at DESC, id DESC LIMIT 5'
  ).all(userId).map((row) => ({
    listName: row.list_name,
    store: row.store,
    totalCents: Number(row.total_cents),
    purchasedAt: row.purchased_at,
  }));

  return {
    currency: settings.currency,
    exchangeRate: settings.exchangeRate,
    locale: settings.regionalFormat,
    today: todayDate(),
    budget: {
      month,
      limitCents: budget.totalLimitCents,
      spentCents: budget.totalSpentCents,
      remainingCents: budget.remainingCents,
      percent: budget.percent,
      categories: budget.categories
        .filter((category) => category.spentCents > 0 || category.limitCents > 0)
        .slice(0, 6)
        .map((category) => ({
          name: category.name,
          limitCents: category.limitCents,
          spentCents: category.spentCents,
          overBudget: category.overBudget,
        })),
      overBudget: budget.overBudget,
    },
    lists: {
      active: activeLists.length,
      itemsToBuy: activeLists.reduce((sum, list) => sum + Number(list.to_buy), 0),
      estimatedCents: Math.round(activeLists.reduce((sum, list) => sum + Number(list.estimate), 0)),
      names: activeLists.slice(0, 5).map((list) => list.name),
      highPriority,
    },
    compare: {
      products: compare
        .filter((product) => product.best)
        .sort((a, b) => b.savingsCents - a.savingsCents)
        .slice(0, 5)
        .map((product) => ({
          name: product.name,
          bestStore: product.best.store,
          bestCents: product.best.priceCents,
          savingsCents: product.savingsCents,
        })),
      potentialSavingsCents: compare.reduce((sum, product) => sum + product.savingsCents, 0),
    },
    history: {
      count: Number(historyRow.count),
      totalCents: Number(historyRow.total),
      recent,
    },
    range: { start, end },
  };
}

function buildInsight(db, userId, settings, budget, compare) {
  const vi = settings.language === 'vi';
  const locale = settings.regionalFormat;
  const money = (cents) => {
    const value = (cents / 100) * settings.exchangeRate;
    try {
      return new Intl.NumberFormat(locale, {
        style: 'currency',
        currency: settings.currency,
        maximumFractionDigits: ['VND', 'JPY', 'KRW'].includes(settings.currency) ? 0 : 2,
      }).format(value);
    } catch {
      return `${settings.currency} ${value.toFixed(2)}`;
    }
  };

  if (budget.overBudget.length) {
    return {
      tone: 'warning',
      title: vi ? 'Cần chú ý ngân sách' : 'Budget needs attention',
      body: vi
        ? `${budget.overBudget.join(', ')} đã vượt hạn mức tháng này. Hãy xem lại các khoản chi lớn.`
        : `${budget.overBudget.join(', ')} ${budget.overBudget.length === 1 ? 'is' : 'are'} over the monthly limit. Review the largest expenses.`,
      provider: 'local',
    };
  }
  if (budget.totalLimitCents > 0 && budget.percent >= 80) {
    return {
      tone: 'warning',
      title: vi ? 'Sắp chạm hạn mức' : 'Approaching your limit',
      body: vi
        ? `Bạn đã dùng ${budget.percent}% ngân sách tháng này, còn ${money(budget.remainingCents)}.`
        : `You have used ${budget.percent}% of this month's budget, with ${money(budget.remainingCents)} left.`,
      provider: 'local',
    };
  }
  const savings = compare.reduce((sum, product) => sum + product.savingsCents, 0);
  if (savings > 0) {
    return {
      tone: 'success',
      title: vi ? 'Tiết kiệm từ so sánh giá' : 'Savings found',
      body: vi
        ? `Mua các sản phẩm đã lưu tại cửa hàng rẻ nhất có thể tiết kiệm ${money(savings)}.`
        : `Buying your saved products at their cheapest store could save ${money(savings)}.`,
      provider: 'local',
    };
  }
  if (budget.totalSpentCents === 0) {
    return {
      tone: 'info',
      title: vi ? 'Bắt đầu theo dõi' : 'Start tracking',
      body: vi
        ? 'Hoàn tất danh sách mua sắm đầu tiên để nhận phân tích ngân sách thực tế.'
        : 'Complete your first shopping list to unlock real budget analysis.',
      provider: 'local',
    };
  }
  return {
    tone: 'success',
    title: vi ? 'Mọi thứ trong tầm kiểm soát' : 'Everything is on track',
    body: vi
      ? `Bạn đã chi ${money(budget.totalSpentCents)} trong tháng này, còn ${money(budget.remainingCents)} trong ngân sách.`
      : `You have spent ${money(budget.totalSpentCents)} this month and have ${money(budget.remainingCents)} left in budget.`,
    provider: 'local',
  };
}

function effectiveRates(settings) {
  return { ...config.RATES, [settings.currency]: settings.exchangeRate };
}

function meta() {
  return {
    currencies: config.CURRENCIES,
    languages: config.LANGUAGES,
    regionalFormats: config.REGIONAL_FORMATS,
    themes: config.THEMES,
    densities: config.DENSITIES,
    aiTones: config.AI_TONES,
    aiDetails: config.AI_DETAILS,
    aiLanguages: config.AI_LANGUAGES,
    units: config.UNITS,
    priorities: config.PRIORITIES,
    rates: config.RATES,
    ratesUpdatedAt: config.RATES_UPDATED_AT,
    aiConfigured: Boolean(config.AI.apiKey),
    aiModel: config.AI.apiKey ? config.AI.model : null,
  };
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

function createApi({ db, config: cfg, limiter }) {
  function checkLimit(key, limit, windowMs, code = 'RATE_LIMITED') {
    if (cfg.RATE_LIMIT_DISABLED) return;
    const result = limiter.hit(key, limit, windowMs);
    if (!result.allowed) {
      const error = new ApiError(429, code, 'Too many attempts. Please wait and try again.');
      error.retryAfter = result.retryAfter;
      throw error;
    }
  }

  function sessionFor(res, user, hours) {
    const session = createSession(db, user.id, {
      hours,
      userAgent: res.userAgent,
    });
    res.cookies.push(sessionCookie(session.token, {
      maxAgeSeconds: hours * 3600,
      secure: res.secure,
    }));
    return session;
  }

  async function handle({ req, res, method, pathname, query, body, user, ip }) {
    const parts = pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
    const root = parts[0] || '';
    const sub = parts[1] || '';

    /* ---------------- health ---------------- */
    if (root === 'health' && method === 'GET') {
      const row = db.prepare('SELECT 1 AS ok').get();
      return {
        data: {
          status: row.ok === 1 ? 'ok' : 'degraded',
          db: 'ok',
          time: nowIso(),
          uptimeSeconds: Math.round(process.uptime()),
        },
      };
    }

    /* ---------------- auth ---------------- */
    if (root === 'auth') {
      if (sub === 'register' && method === 'POST') {
        checkLimit(`register:${ip}`, 8, 60 * 60 * 1000);
        const cleanEmail = vEmail(body.email);
        const name = str(body.name, 'name', { min: 1, max: 80 });
        const plain = vPassword(body.password);
        const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
        if (exists) throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
        const hash = await hashPassword(plain);
        const ts = nowIso();
        const result = transaction(db, () => {
          const info = db.prepare(
            `INSERT INTO users (email, name, password_hash, is_demo, created_at, updated_at)
             VALUES (?, ?, ?, 0, ?, ?)`
          ).run(cleanEmail, name, hash, ts, ts);
          const userId = Number(info.lastInsertRowid);
          createDefaults(db, userId);
          return userId;
        });
        const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(result);
        sessionFor(res, userRow, cfg.SESSION_DAYS * 24);
        return {
          status: 201,
          data: {
            user: mapUser(userRow),
            settings: mapSettings(getSettingsRow(db, result)),
            meta: meta(),
          },
        };
      }

      if (sub === 'login' && method === 'POST') {
        const cleanEmail = vEmail(body.email);
        checkLimit(`login:${ip}:${cleanEmail}`, 10, 15 * 60 * 1000, 'LOGIN_RATE_LIMITED');
        const plain = str(body.password, 'password', { min: 1, max: 200 });
        const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
        const valid = userRow ? await verifyPassword(plain, userRow.password_hash) : false;
        if (!valid) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
        sessionFor(res, userRow, cfg.SESSION_DAYS * 24);
        return {
          data: {
            user: mapUser(userRow),
            settings: mapSettings(getSettingsRow(db, Number(userRow.id))),
            meta: meta(),
          },
        };
      }

      if (sub === 'demo' && method === 'POST') {
        checkLimit(`demo:${ip}`, 10, 60 * 60 * 1000);
        const suffix = Math.random().toString(36).slice(2, 10);
        const cleanEmail = `guest-${suffix}@demo.local`;
        const hash = await hashPassword(`Guest${suffix}9`);
        const ts = nowIso();
        const userId = transaction(db, () => {
          const info = db.prepare(
            `INSERT INTO users (email, name, password_hash, is_demo, created_at, updated_at)
             VALUES (?, 'Guest Shopper', ?, 1, ?, ?)`
          ).run(cleanEmail, hash, ts, ts);
          const id = Number(info.lastInsertRowid);
          createDefaults(db, id);
          seedDemoData(db, id);
          return id;
        });
        const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        sessionFor(res, userRow, cfg.DEMO_SESSION_HOURS);
        return {
          status: 201,
          data: {
            user: mapUser(userRow),
            settings: mapSettings(getSettingsRow(db, userId)),
            meta: meta(),
            demo: true,
          },
        };
      }

      if (sub === 'logout' && method === 'POST') {
        const token = res.sessionToken;
        deleteSession(db, token);
        res.cookies.push(clearCookie({ secure: res.secure }));
        return { data: { loggedOut: true } };
      }

      if (sub === 'me' && method === 'GET') {
        if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Please sign in.');
        return {
          data: {
            user,
            settings: mapSettings(getSettingsRow(db, user.id)),
            meta: meta(),
          },
        };
      }

      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- everything below requires auth ---------------- */
    if (!user) throw new ApiError(401, 'UNAUTHENTICATED', 'Please sign in.');

    /* ---------------- account ---------------- */
    if (root === 'account') {
      if (method === 'GET' && !sub) {
        return { data: { user, settings: mapSettings(getSettingsRow(db, user.id)) } };
      }
      if (method === 'PATCH' && !sub) {
        const current = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
        const name = body.name === undefined ? current.name : str(body.name, 'name', { min: 1, max: 80 });
        const cleanEmail = body.email === undefined ? current.email : vEmail(body.email);
        if (cleanEmail !== current.email) {
          const exists = db.prepare('SELECT id FROM users WHERE email = ? AND id <> ?').get(cleanEmail, user.id);
          if (exists) throw new ApiError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
        }
        db.prepare('UPDATE users SET name = ?, email = ?, updated_at = ? WHERE id = ?')
          .run(name, cleanEmail, nowIso(), user.id);
        const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
        return { data: { user: mapUser(updated) } };
      }
      if (sub === 'password' && method === 'POST') {
        const currentRow = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
        const currentPassword = str(body.currentPassword, 'currentPassword', { min: 1, max: 200 });
        const newPassword = vPassword(body.newPassword, 'newPassword');
        const valid = await verifyPassword(currentPassword, currentRow.password_hash);
        if (!valid) throw new ApiError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
        const hash = await hashPassword(newPassword);
        db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
          .run(hash, nowIso(), user.id);
        if (res.sessionId) {
          db.prepare('DELETE FROM sessions WHERE user_id = ? AND id <> ?').run(user.id, res.sessionId);
        }
        return { data: { changed: true } };
      }
      if (sub === 'export' && method === 'GET') {
        const settings = getSettingsRow(db, user.id);
        const lists = db.prepare('SELECT * FROM lists WHERE user_id = ? ORDER BY id').all(user.id);
        const items = db.prepare('SELECT * FROM items WHERE user_id = ? ORDER BY id').all(user.id);
        const categories = db.prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY id').all(user.id);
        const purchases = db.prepare('SELECT * FROM purchases WHERE user_id = ? ORDER BY id').all(user.id);
        const purchaseItems = db.prepare('SELECT * FROM purchase_items WHERE user_id = ? ORDER BY id').all(user.id);
        const expenses = db.prepare('SELECT * FROM expenses WHERE user_id = ? ORDER BY id').all(user.id);
        const products = db.prepare('SELECT * FROM products WHERE user_id = ? ORDER BY id').all(user.id);
        const quotes = db.prepare('SELECT * FROM quotes WHERE user_id = ? ORDER BY id').all(user.id);
        const messages = db.prepare('SELECT id, role, content, provider, created_at FROM ai_messages WHERE user_id = ? ORDER BY id').all(user.id);
        return {
          data: {
            exportedAt: nowIso(),
            version: 1,
            user: mapUser(db.prepare('SELECT * FROM users WHERE id = ?').get(user.id)),
            settings,
            lists,
            items,
            categories,
            purchases,
            purchaseItems,
            expenses,
            products,
            quotes,
            aiMessages: messages,
          },
          download: `smart-shopping-export-${todayDate()}.json`,
        };
      }
      if (method === 'DELETE' && !sub) {
        if (!user.isDemo) {
          const plain = str(body.password, 'password', { min: 1, max: 200 });
          const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id);
          const valid = await verifyPassword(plain, row.password_hash);
          if (!valid) throw new ApiError(400, 'INVALID_PASSWORD', 'Password is incorrect.');
        }
        db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
        res.cookies.push(clearCookie({ secure: res.secure }));
        return { data: { deleted: true } };
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- settings ---------------- */
    if (root === 'settings') {
      if (method === 'GET' && !sub) {
        return { data: { settings: mapSettings(getSettingsRow(db, user.id)), meta: meta() } };
      }
      if (method === 'PATCH' && !sub) {
        const row = getSettingsRow(db, user.id);
        const next = {
          language: row.language,
          currency: row.currency,
          exchange_rate: row.exchange_rate,
          regional_format: row.regional_format,
          theme: row.theme,
          density: row.density,
          ai_tone: row.ai_tone,
          ai_detail: row.ai_detail,
          ai_share_data: row.ai_share_data,
          ai_language: row.ai_language,
          budget_alerts: row.budget_alerts,
        };
        if (body.language !== undefined) next.language = oneOf(body.language, 'language', cfg.LANGUAGES);
        if (body.currency !== undefined) {
          next.currency = oneOf(body.currency, 'currency', cfg.CURRENCIES);
          if (body.exchangeRate === undefined) next.exchange_rate = cfg.RATES[next.currency];
        }
        if (body.exchangeRate !== undefined) {
          next.exchange_rate = num(body.exchangeRate, 'exchangeRate', { min: 0.000001, max: 1_000_000_000 });
        }
        if (body.regionalFormat !== undefined) next.regional_format = oneOf(body.regionalFormat, 'regionalFormat', cfg.REGIONAL_FORMATS);
        if (body.theme !== undefined) next.theme = oneOf(body.theme, 'theme', cfg.THEMES);
        if (body.density !== undefined) next.density = oneOf(body.density, 'density', cfg.DENSITIES);
        if (body.aiTone !== undefined) next.ai_tone = oneOf(body.aiTone, 'aiTone', cfg.AI_TONES);
        if (body.aiDetail !== undefined) next.ai_detail = oneOf(body.aiDetail, 'aiDetail', cfg.AI_DETAILS);
        if (body.aiShareData !== undefined) next.ai_share_data = bool(body.aiShareData, 'aiShareData') ? 1 : 0;
        if (body.aiLanguage !== undefined) next.ai_language = oneOf(body.aiLanguage, 'aiLanguage', cfg.AI_LANGUAGES);
        if (body.budgetAlerts !== undefined) next.budget_alerts = bool(body.budgetAlerts, 'budgetAlerts') ? 1 : 0;

        db.prepare(
          `UPDATE settings SET language = ?, currency = ?, exchange_rate = ?, regional_format = ?,
            theme = ?, density = ?, ai_tone = ?, ai_detail = ?, ai_share_data = ?,
            ai_language = ?, budget_alerts = ?, updated_at = ? WHERE user_id = ?`
        ).run(
          next.language, next.currency, next.exchange_rate, next.regional_format,
          next.theme, next.density, next.ai_tone, next.ai_detail, next.ai_share_data,
          next.ai_language, next.budget_alerts, nowIso(), user.id
        );
        return {
          data: {
            settings: mapSettings(getSettingsRow(db, user.id)),
            meta: meta(),
          },
        };
      }
      if (sub === 'rates' && method === 'GET') {
        const settings = mapSettings(getSettingsRow(db, user.id));
        return {
          data: {
            base: 'USD',
            rates: effectiveRates(settings),
            defaults: cfg.RATES,
            updatedAt: cfg.RATES_UPDATED_AT,
            source: 'baseline-snapshot',
          },
        };
      }
      if (sub === 'rates' && method === 'POST' && parts[2] === 'reset') {
        const settings = mapSettings(getSettingsRow(db, user.id));
        const fallback = cfg.RATES[settings.currency] || 1;
        db.prepare('UPDATE settings SET exchange_rate = ?, updated_at = ? WHERE user_id = ?')
          .run(fallback, nowIso(), user.id);
        return { data: { settings: mapSettings(getSettingsRow(db, user.id)), exchangeRate: fallback } };
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- dashboard ---------------- */
    if (root === 'dashboard' && method === 'GET') {
      const month = isMonth(query.get('month')) ? query.get('month') : currentMonth();
      const budget = budgetSummary(db, user.id, month);
      const settings = mapSettings(getSettingsRow(db, user.id));
      const lists = db.prepare(
        `SELECT l.*,
          (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id) AS item_count,
          (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id AND i.checked = 1) AS checked_count,
          (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id) AS estimated_cents,
          (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id AND i.checked = 1) AS checked_cents
         FROM lists l WHERE l.user_id = ? AND l.status = 'active'
         ORDER BY l.updated_at DESC LIMIT 4`
      ).all(user.id).map(mapList);
      const activeStats = db.prepare(
        `SELECT COUNT(DISTINCT l.id) AS lists,
          COALESCE(SUM(CASE WHEN i.checked = 0 THEN 1 ELSE 0 END), 0) AS to_buy,
          COALESCE(SUM(CASE WHEN i.checked = 0 THEN i.qty * i.price_cents ELSE 0 END), 0) AS estimate
         FROM lists l LEFT JOIN items i ON i.list_id = l.id
         WHERE l.user_id = ? AND l.status = 'active'`
      ).get(user.id);
      const monthPurchases = db.prepare(
        `SELECT COUNT(*) AS count, COALESCE(SUM(total_cents), 0) AS total
         FROM purchases WHERE user_id = ? AND substr(purchased_at, 1, 7) = ?`
      ).get(user.id, month);
      const compare = compareProducts(db, user.id);
      const savings = compare.reduce((sum, product) => sum + product.savingsCents, 0);
      const trendRows = db.prepare(
        `SELECT substr(spent_at, 1, 7) AS month, COALESCE(SUM(amount_cents), 0) AS total
         FROM expenses WHERE user_id = ? AND spent_at >= ? GROUP BY month`
      ).all(user.id, `${shiftMonth(month, -5)}-01`);
      const trendMap = new Map(trendRows.map((row) => [row.month, Number(row.total)]));
      const trend = [];
      for (let i = 5; i >= 0; i -= 1) {
        const m = shiftMonth(month, -i);
        trend.push({ month: m, totalCents: trendMap.get(m) || 0 });
      }
      const recentPurchases = db.prepare(
        'SELECT * FROM purchases WHERE user_id = ? ORDER BY purchased_at DESC, id DESC LIMIT 3'
      ).all(user.id).map(mapPurchase);

      return {
        data: {
          month,
          budget,
          lists: {
            activeCount: Number(activeStats.lists || 0),
            itemsToBuy: Number(activeStats.to_buy || 0),
            estimatedCents: Math.round(Number(activeStats.estimate || 0)),
            recent: lists,
          },
          purchases: {
            monthCount: Number(monthPurchases.count),
            monthTotalCents: Number(monthPurchases.total),
            recent: recentPurchases,
          },
          compare: {
            productCount: compare.length,
            potentialSavingsCents: savings,
          },
          trend,
          insight: buildInsight(db, user.id, settings, budget, compare),
        },
      };
    }

    /* ---------------- lists ---------------- */
    if (root === 'lists') {
      if (method === 'GET' && !sub) {
        const status = query.get('status');
        if (status && !cfg.LIST_STATUSES.includes(status)) {
          throw new ApiError(400, 'VALIDATION', 'Invalid list status.', { field: 'status' });
        }
        const q = (query.get('q') || '').trim();
        const params = [user.id];
        let sql = `SELECT l.*,
          (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id) AS item_count,
          (SELECT COUNT(*) FROM items i WHERE i.list_id = l.id AND i.checked = 1) AS checked_count,
          (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id) AS estimated_cents,
          (SELECT COALESCE(SUM(i.qty * i.price_cents), 0) FROM items i WHERE i.list_id = l.id AND i.checked = 1) AS checked_cents
          FROM lists l WHERE l.user_id = ?`;
        if (status) { sql += ' AND l.status = ?'; params.push(status); }
        if (q) {
          sql += ' AND (l.name LIKE ? OR l.note LIKE ?)';
          params.push(`%${q}%`, `%${q}%`);
        }
        sql += ` ORDER BY CASE l.status WHEN 'active' THEN 0 WHEN 'completed' THEN 1 ELSE 2 END, l.updated_at DESC`;
        const rows = db.prepare(sql).all(...params).map(mapList);
        const counts = db.prepare(
          `SELECT status, COUNT(*) AS n FROM lists WHERE user_id = ? GROUP BY status`
        ).all(user.id);
        const byStatus = { active: 0, completed: 0, archived: 0 };
        for (const row of counts) byStatus[row.status] = Number(row.n);
        return { data: { lists: rows, counts: byStatus } };
      }

      if (method === 'POST' && !sub) {
        const total = db.prepare('SELECT COUNT(*) AS n FROM lists WHERE user_id = ?').get(user.id).n;
        if (Number(total) >= cfg.MAX_LISTS) {
          throw new ApiError(409, 'LIMIT_REACHED', `You can keep up to ${cfg.MAX_LISTS} lists.`);
        }
        const name = str(body.name, 'name', { min: 1, max: 80 });
        const icon = str(body.icon, 'icon', { max: 24, required: false }) || 'cart';
        const listColor = vColor(body.color, 'color');
        const budgetCents = int(body.budgetCents, 'budgetCents', { min: 0, max: 10_000_000_000, required: false, fallback: 0 });
        const note = str(body.note, 'note', { max: 300, required: false }) || '';
        const ts = nowIso();
        const info = db.prepare(
          `INSERT INTO lists (user_id, name, icon, color, budget_cents, status, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`
        ).run(user.id, name, icon, listColor, budgetCents, note, ts, ts);
        const row = getListRow(db, user.id, Number(info.lastInsertRowid));
        return { status: 201, data: { list: mapList(row) } };
      }

      if (sub) {
        const listRow = getListRow(db, user.id, sub);

        if (parts.length === 2 && method === 'GET') {
          const items = db.prepare(
            `SELECT * FROM items WHERE list_id = ? AND user_id = ?
             ORDER BY checked ASC, CASE priority WHEN 'high' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, created_at ASC`
          ).all(listRow.id, user.id).map(mapItem);
          return { data: { list: mapList(listRow), items } };
        }

        if (parts.length === 2 && method === 'PATCH') {
          const next = {
            name: listRow.name,
            icon: listRow.icon,
            color: listRow.color,
            budget_cents: listRow.budget_cents,
            status: listRow.status,
            note: listRow.note,
          };
          if (body.name !== undefined) next.name = str(body.name, 'name', { min: 1, max: 80 });
          if (body.icon !== undefined) next.icon = str(body.icon, 'icon', { max: 24 });
          if (body.color !== undefined) next.color = vColor(body.color);
          if (body.budgetCents !== undefined) next.budget_cents = int(body.budgetCents, 'budgetCents', { min: 0, max: 10_000_000_000 });
          if (body.status !== undefined) next.status = oneOf(body.status, 'status', cfg.LIST_STATUSES);
          if (body.note !== undefined) next.note = str(body.note, 'note', { max: 300, required: false }) || '';
          db.prepare(
            `UPDATE lists SET name = ?, icon = ?, color = ?, budget_cents = ?, status = ?, note = ?, updated_at = ?
             WHERE id = ? AND user_id = ?`
          ).run(next.name, next.icon, next.color, next.budget_cents, next.status, next.note, nowIso(), listRow.id, user.id);
          return { data: { list: mapList(getListRow(db, user.id, listRow.id)) } };
        }

        if (parts.length === 2 && method === 'DELETE') {
          db.prepare('DELETE FROM lists WHERE id = ? AND user_id = ?').run(listRow.id, user.id);
          return { data: { deleted: true } };
        }

        if (sub === String(listRow.id) && parts[2] === 'items' && method === 'POST') {
          const count = db.prepare('SELECT COUNT(*) AS n FROM items WHERE list_id = ?').get(listRow.id).n;
          if (Number(count) >= cfg.MAX_LIST_ITEMS) {
            throw new ApiError(409, 'LIMIT_REACHED', `A list can hold up to ${cfg.MAX_LIST_ITEMS} items.`);
          }
          const name = str(body.name, 'name', { min: 1, max: 120 });
          const category = ensureCategory(db, user.id, body.category || 'Other');
          const qty = num(body.qty, 'qty', { min: 0.001, max: 1_000_000, required: false, fallback: 1 });
          const unit = oneOf(body.unit, 'unit', cfg.UNITS, 'pcs');
          const priceCents = int(body.priceCents, 'priceCents', { min: 0, max: 1_000_000_000, required: false, fallback: 0 });
          const store = str(body.store, 'store', { max: 80, required: false }) || '';
          const note = str(body.note, 'note', { max: 300, required: false }) || '';
          const priority = oneOf(body.priority, 'priority', cfg.PRIORITIES, 'normal');
          const ts = nowIso();
          const info = db.prepare(
            `INSERT INTO items (list_id, user_id, name, category, qty, unit, price_cents, store, note, priority, checked, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
          ).run(listRow.id, user.id, name, category, qty, unit, priceCents, store, note, priority, ts, ts);
          db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listRow.id);
          return {
            status: 201,
            data: { item: mapItem(db.prepare('SELECT * FROM items WHERE id = ?').get(Number(info.lastInsertRowid))) },
          };
        }

        if (sub === String(listRow.id) && parts[2] === 'complete' && method === 'POST') {
          if (listRow.status === 'completed') {
            throw new ApiError(409, 'ALREADY_COMPLETED', 'This list has already been completed.');
          }
          const checkedOnly = bool(body.checkedOnly, 'checkedOnly', true);
          const items = db.prepare(
            `SELECT * FROM items WHERE list_id = ? AND user_id = ? ${checkedOnly ? 'AND checked = 1' : ''} ORDER BY id`
          ).all(listRow.id, user.id);
          if (items.length === 0) {
            throw new ApiError(409, 'NO_ITEMS', checkedOnly
              ? 'Check at least one item before completing the list.'
              : 'Add at least one item before completing the list.');
          }
          const purchasedAt = body.purchasedAt === undefined ? todayDate() : body.purchasedAt;
          if (!isDate(purchasedAt)) {
            throw new ApiError(400, 'VALIDATION', 'purchasedAt must be YYYY-MM-DD.', { field: 'purchasedAt' });
          }
          const storeInput = body.store === undefined
            ? (items.find((item) => item.store)?.store || '')
            : str(body.store, 'store', { max: 80, required: false }) || '';
          const note = str(body.note, 'note', { max: 300, required: false }) || '';
          const settings = mapSettings(getSettingsRow(db, user.id));
          const total = items.reduce((sum, item) => sum + Math.round(Number(item.qty) * Number(item.price_cents)), 0);
          const ts = nowIso();

          const purchaseId = transaction(db, () => {
            const info = db.prepare(
              `INSERT INTO purchases (user_id, list_id, list_name, store, currency, exchange_rate, total_cents, item_count, note, purchased_at, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
            ).run(
              user.id, listRow.id, listRow.name, storeInput, settings.currency, settings.exchangeRate,
              total, items.length, note, purchasedAt, ts
            );
            const pid = Number(info.lastInsertRowid);
            const insertItem = db.prepare(
              `INSERT INTO purchase_items (purchase_id, user_id, name, category, qty, unit, price_cents, store)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
            );
            const byCategory = new Map();
            for (const item of items) {
              insertItem.run(pid, user.id, item.name, item.category, item.qty, item.unit, item.price_cents, item.store);
              const line = Math.round(Number(item.qty) * Number(item.price_cents));
              byCategory.set(item.category, (byCategory.get(item.category) || 0) + line);
            }
            const insertExpense = db.prepare(
              `INSERT INTO expenses (user_id, purchase_id, category, amount_cents, note, spent_at, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?)`
            );
            for (const [category, amount] of byCategory) {
              insertExpense.run(user.id, pid, category, amount, `Purchase: ${listRow.name}`, purchasedAt, ts);
            }
            db.prepare(`UPDATE lists SET status = 'completed', updated_at = ? WHERE id = ?`).run(ts, listRow.id);
            return pid;
          });

          const purchase = db.prepare('SELECT * FROM purchases WHERE id = ?').get(purchaseId);
          return { status: 201, data: { purchase: mapPurchase(purchase), list: mapList(getListRow(db, user.id, listRow.id)) } };
        }

        if (sub === String(listRow.id) && parts[2] === 'duplicate' && method === 'POST') {
          const total = db.prepare('SELECT COUNT(*) AS n FROM lists WHERE user_id = ?').get(user.id).n;
          if (Number(total) >= cfg.MAX_LISTS) {
            throw new ApiError(409, 'LIMIT_REACHED', `You can keep up to ${cfg.MAX_LISTS} lists.`);
          }
          const items = db.prepare('SELECT * FROM items WHERE list_id = ? AND user_id = ? ORDER BY id').all(listRow.id, user.id);
          const ts = nowIso();
          const newId = transaction(db, () => {
            const info = db.prepare(
              `INSERT INTO lists (user_id, name, icon, color, budget_cents, status, note, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`
            ).run(user.id, `${listRow.name} (copy)`, listRow.icon, listRow.color, listRow.budget_cents, listRow.note, ts, ts);
            const id = Number(info.lastInsertRowid);
            const insert = db.prepare(
              `INSERT INTO items (list_id, user_id, name, category, qty, unit, price_cents, store, note, priority, checked, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`
            );
            for (const item of items) {
              insert.run(id, user.id, item.name, item.category, item.qty, item.unit, item.price_cents, item.store, item.note, item.priority, ts, ts);
            }
            return id;
          });
          return { status: 201, data: { list: mapList(getListRow(db, user.id, newId)) } };
        }
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- items ---------------- */
    if (root === 'items') {
      if (sub) {
        const itemRow = getItemRow(db, user.id, sub);
        if (method === 'PATCH') {
          const next = {
            name: itemRow.name,
            category: itemRow.category,
            qty: itemRow.qty,
            unit: itemRow.unit,
            price_cents: itemRow.price_cents,
            store: itemRow.store,
            note: itemRow.note,
            priority: itemRow.priority,
            checked: itemRow.checked,
          };
          if (body.name !== undefined) next.name = str(body.name, 'name', { min: 1, max: 120 });
          if (body.category !== undefined) next.category = ensureCategory(db, user.id, body.category);
          if (body.qty !== undefined) next.qty = num(body.qty, 'qty', { min: 0.001, max: 1_000_000 });
          if (body.unit !== undefined) next.unit = oneOf(body.unit, 'unit', cfg.UNITS);
          if (body.priceCents !== undefined) next.price_cents = int(body.priceCents, 'priceCents', { min: 0, max: 1_000_000_000 });
          if (body.store !== undefined) next.store = str(body.store, 'store', { max: 80, required: false }) || '';
          if (body.note !== undefined) next.note = str(body.note, 'note', { max: 300, required: false }) || '';
          if (body.priority !== undefined) next.priority = oneOf(body.priority, 'priority', cfg.PRIORITIES);
          if (body.checked !== undefined) next.checked = bool(body.checked, 'checked') ? 1 : 0;
          const ts = nowIso();
          db.prepare(
            `UPDATE items SET name = ?, category = ?, qty = ?, unit = ?, price_cents = ?, store = ?, note = ?, priority = ?, checked = ?, updated_at = ?
             WHERE id = ? AND user_id = ?`
          ).run(
            next.name, next.category, next.qty, next.unit, next.price_cents, next.store,
            next.note, next.priority, next.checked, ts, itemRow.id, user.id
          );
          db.prepare('UPDATE lists SET updated_at = ? WHERE id = ? AND user_id = ?').run(ts, itemRow.list_id, user.id);
          return { data: { item: mapItem(db.prepare('SELECT * FROM items WHERE id = ?').get(itemRow.id)) } };
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(itemRow.id, user.id);
          db.prepare('UPDATE lists SET updated_at = ? WHERE id = ? AND user_id = ?').run(nowIso(), itemRow.list_id, user.id);
          return { data: { deleted: true } };
        }
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- budget ---------------- */
    if (root === 'budget') {
      if (method === 'GET' && !sub) {
        const month = isMonth(query.get('month')) ? query.get('month') : currentMonth();
        return { data: budgetSummary(db, user.id, month) };
      }
      if (sub === 'categories') {
        if (method === 'GET' && parts.length === 2) {
          const month = isMonth(query.get('month')) ? query.get('month') : currentMonth();
          return { data: budgetSummary(db, user.id, month) };
        }
        if (method === 'POST' && parts.length === 2) {
          const name = str(body.name, 'name', { min: 1, max: 40 });
          const icon = str(body.icon, 'icon', { max: 24, required: false }) || 'tag';
          const catColor = vColor(body.color, 'color');
          const limitCents = int(body.limitCents, 'limitCents', { min: 0, max: 10_000_000_000, required: false, fallback: 0 });
          const exists = db.prepare('SELECT id FROM categories WHERE user_id = ? AND name = ?').get(user.id, name);
          if (exists) throw new ApiError(409, 'CATEGORY_EXISTS', 'A category with this name already exists.');
          const info = db.prepare(
            `INSERT INTO categories (user_id, name, icon, color, monthly_limit_cents, created_at)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).run(user.id, name, icon, catColor, limitCents, nowIso());
          const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(info.lastInsertRowid));
          return { status: 201, data: { category: mapCategory(row) } };
        }
        if (parts.length === 3) {
          const id = int(parts[2], 'id', { min: 1 });
          const row = db.prepare('SELECT * FROM categories WHERE id = ? AND user_id = ?').get(id, user.id);
          if (!row) throw new ApiError(404, 'CATEGORY_NOT_FOUND', 'Category not found.');
          if (method === 'PATCH') {
            const name = body.name === undefined ? row.name : str(body.name, 'name', { min: 1, max: 40 });
            const icon = body.icon === undefined ? row.icon : str(body.icon, 'icon', { max: 24 });
            const catColor = body.color === undefined ? row.color : vColor(body.color);
            const limitCents = body.limitCents === undefined
              ? row.monthly_limit_cents
              : int(body.limitCents, 'limitCents', { min: 0, max: 10_000_000_000 });
            if (name !== row.name) {
              const exists = db.prepare('SELECT id FROM categories WHERE user_id = ? AND name = ? AND id <> ?')
                .get(user.id, name, id);
              if (exists) throw new ApiError(409, 'CATEGORY_EXISTS', 'A category with this name already exists.');
            }
            db.prepare(
              'UPDATE categories SET name = ?, icon = ?, color = ?, monthly_limit_cents = ? WHERE id = ? AND user_id = ?'
            ).run(name, icon, catColor, limitCents, id, user.id);
            const updated = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
            return { data: { category: mapCategory(updated) } };
          }
          if (method === 'DELETE') {
            db.prepare('DELETE FROM categories WHERE id = ? AND user_id = ?').run(id, user.id);
            return { data: { deleted: true } };
          }
        }
      }
      if (sub === 'expenses') {
        const month = isMonth(query.get('month')) ? query.get('month') : currentMonth();
        const { start, end } = monthRange(month);
        if (method === 'GET') {
          const rows = db.prepare(
            `SELECT * FROM expenses WHERE user_id = ? AND spent_at >= ? AND spent_at < ?
             ORDER BY spent_at DESC, id DESC`
          ).all(user.id, start, end);
          return {
            data: {
              month,
              expenses: rows.map((row) => ({
                id: Number(row.id),
                purchaseId: row.purchase_id === null ? null : Number(row.purchase_id),
                category: row.category,
                amountCents: Number(row.amount_cents),
                note: row.note,
                spentAt: row.spent_at,
              })),
            },
          };
        }
        if (method === 'POST') {
          const category = ensureCategory(db, user.id, body.category || 'Other');
          const amountCents = int(body.amountCents, 'amountCents', { min: 1, max: 10_000_000_000 });
          const note = str(body.note, 'note', { max: 300, required: false }) || '';
          const spentAt = body.spentAt === undefined ? todayDate() : body.spentAt;
          if (!isDate(spentAt)) throw new ApiError(400, 'VALIDATION', 'spentAt must be YYYY-MM-DD.', { field: 'spentAt' });
          const info = db.prepare(
            `INSERT INTO expenses (user_id, purchase_id, category, amount_cents, note, spent_at, created_at)
             VALUES (?, NULL, ?, ?, ?, ?, ?)`
          ).run(user.id, category, amountCents, note, spentAt, nowIso());
          return {
            status: 201,
            data: {
              expense: {
                id: Number(info.lastInsertRowid),
                purchaseId: null,
                category,
                amountCents,
                note,
                spentAt,
              },
            },
          };
        }
        if (method === 'DELETE' && parts.length === 3) {
          const id = int(parts[2], 'id', { min: 1 });
          const row = db.prepare('SELECT id FROM expenses WHERE id = ? AND user_id = ?').get(id, user.id);
          if (!row) throw new ApiError(404, 'EXPENSE_NOT_FOUND', 'Expense not found.');
          db.prepare('DELETE FROM expenses WHERE id = ? AND user_id = ?').run(id, user.id);
          return { data: { deleted: true } };
        }
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- history ---------------- */
    if (root === 'history') {
      if (method === 'GET' && !sub) {
        const q = (query.get('q') || '').trim();
        const from = query.get('from');
        const to = query.get('to');
        if (from && !isDate(from)) throw new ApiError(400, 'VALIDATION', 'from must be YYYY-MM-DD.');
        if (to && !isDate(to)) throw new ApiError(400, 'VALIDATION', 'to must be YYYY-MM-DD.');
        const params = [user.id];
        let sql = 'SELECT * FROM purchases WHERE user_id = ?';
        if (q) {
          sql += ' AND (list_name LIKE ? OR store LIKE ? OR note LIKE ?)';
          params.push(`%${q}%`, `%${q}%`, `%${q}%`);
        }
        if (from) { sql += ' AND purchased_at >= ?'; params.push(from); }
        if (to) { sql += ' AND purchased_at <= ?'; params.push(to); }
        sql += ' ORDER BY purchased_at DESC, id DESC LIMIT 500';
        const rows = db.prepare(sql).all(...params).map(mapPurchase);
        const total = rows.reduce((sum, row) => sum + row.totalCents, 0);
        return { data: { purchases: rows, totalCents: total, count: rows.length } };
      }
      if (sub && method === 'GET' && parts.length === 2) {
        const row = getPurchaseRow(db, user.id, sub);
        const items = db.prepare('SELECT * FROM purchase_items WHERE purchase_id = ? AND user_id = ? ORDER BY id')
          .all(row.id, user.id).map((item) => ({
            id: Number(item.id),
            name: item.name,
            category: item.category,
            qty: Number(item.qty),
            unit: item.unit,
            priceCents: Number(item.price_cents),
            lineTotalCents: Math.round(Number(item.qty) * Number(item.price_cents)),
            store: item.store,
          }));
        return { data: { purchase: mapPurchase(row), items } };
      }
      if (sub && method === 'PATCH' && parts.length === 2) {
        const row = getPurchaseRow(db, user.id, sub);
        const note = body.note === undefined ? row.note : str(body.note, 'note', { max: 300, required: false }) || '';
        db.prepare('UPDATE purchases SET note = ? WHERE id = ? AND user_id = ?').run(note, row.id, user.id);
        return { data: { purchase: mapPurchase(db.prepare('SELECT * FROM purchases WHERE id = ?').get(row.id)) } };
      }
      if (sub && method === 'DELETE' && parts.length === 2) {
        const row = getPurchaseRow(db, user.id, sub);
        db.prepare('DELETE FROM purchases WHERE id = ? AND user_id = ?').run(row.id, user.id);
        return { data: { deleted: true } };
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- products / compare ---------------- */
    if (root === 'products' || root === 'quotes') {
      if (root === 'products' && method === 'GET' && !sub) {
        const q = (query.get('q') || '').trim();
        const products = compareProducts(db, user.id, q);
        return {
          data: {
            products,
            potentialSavingsCents: products.reduce((sum, product) => sum + product.savingsCents, 0),
          },
        };
      }
      if (root === 'products' && method === 'POST' && !sub) {
        const total = db.prepare('SELECT COUNT(*) AS n FROM products WHERE user_id = ?').get(user.id).n;
        if (Number(total) >= cfg.MAX_PRODUCTS) {
          throw new ApiError(409, 'LIMIT_REACHED', `You can compare up to ${cfg.MAX_PRODUCTS} products.`);
        }
        const name = str(body.name, 'name', { min: 1, max: 120 });
        const category = ensureCategory(db, user.id, body.category || 'Other');
        const unit = oneOf(body.unit, 'unit', cfg.UNITS, 'pcs');
        const note = str(body.note, 'note', { max: 300, required: false }) || '';
        const exists = db.prepare('SELECT id FROM products WHERE user_id = ? AND name = ?').get(user.id, name);
        if (exists) throw new ApiError(409, 'PRODUCT_EXISTS', 'This product is already in your comparison list.');
        const info = db.prepare(
          `INSERT INTO products (user_id, name, category, unit, note, created_at) VALUES (?, ?, ?, ?, ?, ?)`
        ).run(user.id, name, category, unit, note, nowIso());
        const row = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(info.lastInsertRowid));
        return { status: 201, data: { product: mapProduct(row, []) } };
      }
      if (root === 'products' && sub && parts.length === 2) {
        const row = getProductRow(db, user.id, sub);
        if (method === 'GET') {
          const quotes = db.prepare('SELECT * FROM quotes WHERE product_id = ? AND user_id = ?').all(row.id, user.id)
            .map((quote) => ({
              id: Number(quote.id),
              productId: Number(quote.product_id),
              store: quote.store,
              priceCents: Number(quote.price_cents),
              updatedAt: quote.updated_at,
            }));
          return { data: { product: mapProduct(row, quotes) } };
        }
        if (method === 'PATCH') {
          const name = body.name === undefined ? row.name : str(body.name, 'name', { min: 1, max: 120 });
          const category = body.category === undefined ? row.category : ensureCategory(db, user.id, body.category);
          const unit = body.unit === undefined ? row.unit : oneOf(body.unit, 'unit', cfg.UNITS);
          const note = body.note === undefined ? row.note : str(body.note, 'note', { max: 300, required: false }) || '';
          if (name !== row.name) {
            const exists = db.prepare('SELECT id FROM products WHERE user_id = ? AND name = ? AND id <> ?')
              .get(user.id, name, row.id);
            if (exists) throw new ApiError(409, 'PRODUCT_EXISTS', 'This product is already in your comparison list.');
          }
          db.prepare('UPDATE products SET name = ?, category = ?, unit = ?, note = ? WHERE id = ? AND user_id = ?')
            .run(name, category, unit, note, row.id, user.id);
          const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(row.id);
          return { data: { product: mapProduct(updated, []) } };
        }
        if (method === 'DELETE') {
          db.prepare('DELETE FROM products WHERE id = ? AND user_id = ?').run(row.id, user.id);
          return { data: { deleted: true } };
        }
      }
      if (root === 'products' && parts[2] === 'quotes' && method === 'POST' && parts.length === 3) {
        const row = getProductRow(db, user.id, parts[1]);
        const store = str(body.store, 'store', { min: 1, max: 80 });
        const priceCents = int(body.priceCents, 'priceCents', { min: 0, max: 1_000_000_000 });
        const count = db.prepare('SELECT COUNT(*) AS n FROM quotes WHERE product_id = ?').get(row.id).n;
        const existing = db.prepare('SELECT id FROM quotes WHERE product_id = ? AND store = ?').get(row.id, store);
        if (!existing && Number(count) >= cfg.MAX_QUOTES_PER_PRODUCT) {
          throw new ApiError(409, 'LIMIT_REACHED', `A product can have up to ${cfg.MAX_QUOTES_PER_PRODUCT} store quotes.`);
        }
        db.prepare(
          `INSERT INTO quotes (product_id, user_id, store, price_cents, updated_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(product_id, store) DO UPDATE SET price_cents = excluded.price_cents, updated_at = excluded.updated_at`
        ).run(row.id, user.id, store, priceCents, nowIso());
        const quotes = db.prepare('SELECT * FROM quotes WHERE product_id = ? AND user_id = ?').all(row.id, user.id)
          .map((quote) => ({
            id: Number(quote.id),
            productId: Number(quote.product_id),
            store: quote.store,
            priceCents: Number(quote.price_cents),
            updatedAt: quote.updated_at,
          }));
        return { status: 201, data: { product: mapProduct(row, quotes) } };
      }
      if (root === 'quotes' && method === 'DELETE' && sub) {
        const id = int(sub, 'id', { min: 1 });
        const row = db.prepare('SELECT * FROM quotes WHERE id = ? AND user_id = ?').get(id, user.id);
        if (!row) throw new ApiError(404, 'QUOTE_NOT_FOUND', 'Store quote not found.');
        db.prepare('DELETE FROM quotes WHERE id = ? AND user_id = ?').run(id, user.id);
        return { data: { deleted: true } };
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- currency ---------------- */
    if (root === 'currency') {
      if (sub === 'rates' && method === 'GET') {
        const settings = mapSettings(getSettingsRow(db, user.id));
        return {
          data: {
            base: 'USD',
            rates: effectiveRates(settings),
            defaults: cfg.RATES,
            updatedAt: cfg.RATES_UPDATED_AT,
            source: 'baseline-snapshot',
            displayCurrency: settings.currency,
            exchangeRate: settings.exchangeRate,
          },
        };
      }
      if (sub === 'convert' && method === 'POST') {
        const amount = num(body.amount, 'amount', { min: 0, max: 1e15 });
        const from = oneOf(body.from, 'from', cfg.CURRENCIES);
        const to = oneOf(body.to, 'to', cfg.CURRENCIES);
        const settings = mapSettings(getSettingsRow(db, user.id));
        const rates = effectiveRates(settings);
        const usd = amount / rates[from];
        const converted = usd * rates[to];
        return {
          data: {
            amount,
            from,
            to,
            rate: round2(rates[to] / rates[from]),
            result: round2(converted),
            rates,
            updatedAt: cfg.RATES_UPDATED_AT,
            source: 'baseline-snapshot',
          },
        };
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- AI ---------------- */
    if (root === 'ai') {
      if (sub === 'messages' && method === 'GET') {
        const rows = db.prepare(
          'SELECT id, role, content, provider, created_at FROM ai_messages WHERE user_id = ? ORDER BY id ASC LIMIT 200'
        ).all(user.id);
        return {
          data: {
            messages: rows.map((row) => ({
              id: Number(row.id),
              role: row.role,
              content: row.content,
              provider: row.provider,
              createdAt: row.created_at,
            })),
            aiConfigured: Boolean(cfg.AI.apiKey),
            model: cfg.AI.apiKey ? cfg.AI.model : null,
          },
        };
      }
      if (sub === 'messages' && method === 'DELETE') {
        db.prepare('DELETE FROM ai_messages WHERE user_id = ?').run(user.id);
        return { data: { cleared: true } };
      }
      if (sub === 'chat' && method === 'POST') {
        checkLimit(`ai:${user.id}`, 30, 60 * 1000, 'AI_RATE_LIMITED');
        const message = str(body.message, 'message', { min: 1, max: 2000 });
        const settings = mapSettings(getSettingsRow(db, user.id));
        const count = db.prepare('SELECT COUNT(*) AS n FROM ai_messages WHERE user_id = ?').get(user.id).n;
        if (Number(count) >= cfg.MAX_AI_MESSAGES) {
          throw new ApiError(409, 'LIMIT_REACHED', 'Chat history is full. Clear the conversation to continue.');
        }
        const history = db.prepare(
          'SELECT role, content FROM ai_messages WHERE user_id = ? ORDER BY id DESC LIMIT 10'
        ).all(user.id).reverse();
        const ts = nowIso();
        const userInfo = db.prepare(
          `INSERT INTO ai_messages (user_id, role, content, provider, created_at) VALUES (?, 'user', ?, 'user', ?)`
        ).run(user.id, message, ts);
        const context = settings.aiShareData ? buildAiContext(db, user.id, settings) : {
          currency: settings.currency,
          exchangeRate: settings.exchangeRate,
          locale: settings.regionalFormat,
          budget: { limitCents: 0, spentCents: 0, remainingCents: 0, percent: 0, categories: [], overBudget: [] },
          lists: { active: 0, itemsToBuy: 0, estimatedCents: 0, names: [], highPriority: [] },
          compare: { products: [], potentialSavingsCents: 0 },
          history: { count: 0, totalCents: 0, recent: [] },
        };
        const answer = await generateAnswer({
          config: cfg,
          settings,
          context,
          history,
          message,
        });
        const info = db.prepare(
          `INSERT INTO ai_messages (user_id, role, content, provider, created_at) VALUES (?, 'assistant', ?, ?, ?)`
        ).run(user.id, answer.content, answer.provider, nowIso());
        return {
          status: 201,
          data: {
            userMessage: {
              id: Number(userInfo.lastInsertRowid), role: 'user', content: message, provider: 'user', createdAt: ts,
            },
            message: {
              id: Number(info.lastInsertRowid),
              role: 'assistant',
              content: answer.content,
              provider: answer.provider,
              createdAt: nowIso(),
            },
            warning: answer.warning || null,
            aiConfigured: Boolean(cfg.AI.apiKey),
            model: cfg.AI.apiKey ? cfg.AI.model : null,
          },
        };
      }
      throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
    }

    /* ---------------- global search ---------------- */
    if (root === 'search' && method === 'GET') {
      const q = (query.get('q') || '').trim();
      if (q.length < 1) return { data: { query: q, groups: [] } };
      if (q.length > 100) throw new ApiError(400, 'VALIDATION', 'Search query is too long.');
      const like = `%${q}%`;
      const lists = db.prepare(
        `SELECT id, name, status, note FROM lists WHERE user_id = ? AND (name LIKE ? OR note LIKE ?) ORDER BY updated_at DESC LIMIT 5`
      ).all(user.id, like, like);
      const items = db.prepare(
        `SELECT i.id, i.name, i.list_id, i.checked, l.name AS list_name
         FROM items i JOIN lists l ON l.id = i.list_id
         WHERE i.user_id = ? AND (i.name LIKE ? OR i.store LIKE ?) ORDER BY i.updated_at DESC LIMIT 6`
      ).all(user.id, like, like);
      const products = db.prepare(
        `SELECT id, name, category FROM products WHERE user_id = ? AND (name LIKE ? OR category LIKE ?) LIMIT 5`
      ).all(user.id, like, like);
      const purchases = db.prepare(
        `SELECT id, list_name, store, total_cents, purchased_at FROM purchases
         WHERE user_id = ? AND (list_name LIKE ? OR store LIKE ? OR note LIKE ?) ORDER BY purchased_at DESC LIMIT 5`
      ).all(user.id, like, like);
      const groups = [
        {
          type: 'lists',
          label: 'Lists',
          items: lists.map((row) => ({
            id: Number(row.id),
            title: row.name,
            subtitle: row.status,
            href: `#/lists/${row.id}`,
          })),
        },
        {
          type: 'items',
          label: 'Items',
          items: items.map((row) => ({
            id: Number(row.id),
            title: row.name,
            subtitle: row.list_name,
            href: `#/lists/${row.list_id}`,
          })),
        },
        {
          type: 'products',
          label: 'Products',
          items: products.map((row) => ({
            id: Number(row.id),
            title: row.name,
            subtitle: row.category,
            href: '#/compare',
          })),
        },
        {
          type: 'purchases',
          label: 'Purchases',
          items: purchases.map((row) => ({
            id: Number(row.id),
            title: row.list_name,
            subtitle: `${row.store || '—'} · ${row.purchased_at}`,
            href: '#/history',
          })),
        },
      ].filter((group) => group.items.length > 0);
      return { data: { query: q, groups } };
    }

    /* ---------------- demo insight endpoint ---------------- */
    if (root === 'insights' && method === 'GET') {
      const month = isMonth(query.get('month')) ? query.get('month') : currentMonth();
      const settings = mapSettings(getSettingsRow(db, user.id));
      const budget = budgetSummary(db, user.id, month);
      const compare = compareProducts(db, user.id);
      return { data: { insight: buildInsight(db, user.id, settings, budget, compare) } };
    }

    throw new ApiError(404, 'NOT_FOUND', 'Endpoint not found.');
  }

  return { handle, meta, buildAiContext, budgetSummary, compareProducts, localAnswer };
}

module.exports = { createApi, meta };
