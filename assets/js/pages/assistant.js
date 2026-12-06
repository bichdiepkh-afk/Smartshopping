/* ============================================================
   AI Assistant page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

let messages = [];
let isSending = false;
let abortController = null;

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;

  // Restore messages from state
  messages = (state.ai?.messages || []).map(m => ({ ...m }));

  async function checkAiStatus() {
    try {
      const res = await fetch('/api/ai/status');
      const data = await res.json();
      return data.configured === true;
    } catch {
      return false;
    }
  }

  function renderMessages() {
    const chatEl = document.getElementById('chat-messages');
    if (!chatEl) return;
    chatEl.innerHTML = messages.length === 0 ? `
      <div class="empty" style="padding:40px 20px">
        <div class="empty__art">🤖</div>
        <div class="empty__title">${t('assistant.title')}</div>
        <div class="empty__text">${t('assistant.start_chat')}</div>
        <div class="empty__action" style="margin-top:16px">
          <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center">
            <button class="btn btn--soft btn--sm" data-suggestion="analyze">📊 ${t('assistant.analyze_budget')}</button>
            <button class="btn btn--soft btn--sm" data-suggestion="optimize">📋 ${t('assistant.optimize_list')}</button>
            <button class="btn btn--soft btn--sm" data-suggestion="deals">🏷️ ${t('assistant.find_deals')}</button>
            <button class="btn btn--soft btn--sm" data-suggestion="meals">🍽️ ${t('assistant.suggest_meals')}</button>
          </div>
        </div>
      </div>
    ` : messages.map((m, i) => `
      <div class="txn-row" style="cursor:default;grid-template-columns:auto 1fr;gap:10px;padding:12px 0;border-bottom:${i < messages.length - 1 ? '1px solid var(--border)' : 'none'}">
        <div style="font-size:20px">${m.role === 'user' ? '👤' : '🤖'}</div>
        <div>
          <div style="font-weight:${m.role === 'user' ? '600' : '700'};margin-bottom:4px">${m.role === 'user' ? 'You' : 'Smart Shopping AI'}</div>
          <div style="color:var(--text-secondary);line-height:1.6;font-size:13px">${UI.markdownLite(m.content)}</div>
        </div>
      </div>
    `).join('');

    chatEl.scrollTop = chatEl.scrollHeight;
  }

  async function sendMessage(text) {
    if (isSending || !text.trim()) return;
    isSending = true;

    const userMsg = { role: 'user', content: text.trim() };
    messages.push(userMsg);
    update(s => { s.ai.messages.push(userMsg); }, { type: 'ai-message' });
    renderMessages();

    document.getElementById('chat-input').value = '';
    document.getElementById('chat-send-btn').disabled = true;
    document.getElementById('chat-send-btn').textContent = '⏳';

    // Build context from app data
    const context = {
      budget: state.budget,
      transactions: state.transactions?.slice(-50),
      lists: state.lists,
      products: state.products?.slice(-20),
      settings: { currency: state.settings.currency },
    };

    try {
      abortController = new AbortController();
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.slice(-10).map(m => ({ role: m.role, content: m.content })),
          context,
          language: lang,
          currency,
        }),
        signal: abortController.signal,
      });

      const data = await res.json();
      if (data.error) {
        throw new Error(data.message || data.error);
      }

      const reply = { role: 'assistant', content: data.content };
      messages.push(reply);
      update(s => { s.ai.messages.push(reply); }, { type: 'ai-reply' });
      renderMessages();
    } catch (err) {
      if (err.name === 'AbortError') return;
      const errorMsg = { role: 'assistant', content: `⚠️ ${t('assistant.error')}\n\n${err.message || ''}` };
      messages.push(errorMsg);
      update(s => { s.ai.messages.push(errorMsg); }, { type: 'ai-error' });
      renderMessages();
    }

    isSending = false;
    document.getElementById('chat-send-btn').disabled = false;
    document.getElementById('chat-send-btn').textContent = t('assistant.send');
  }

  const aiConfigured = await checkAiStatus();

  try {
    container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">🤖 ${t('nav.assistant')}</div>
          <h1>${t('assistant.title')}</h1>
          <p class="page-head__sub">${t('assistant.subtitle')}</p>
        </div>
        <div class="page-head__actions">
          ${messages.length > 0 ? `<button class="btn btn--secondary btn--sm" id="clear-chat-btn">🗑️ ${t('assistant.clear')}</button>` : ''}
          <span class="badge ${aiConfigured ? 'badge--success' : 'badge--warning'}">${aiConfigured ? '✓ AI Ready' : '⚠️ Not configured'}</span>
        </div>
      </div>

      ${!aiConfigured ? `
        <div class="insight-banner" style="margin-top:12px">
          <div class="insight-banner__icon">⚠️</div>
          <div class="insight-banner__text"><strong>${t('assistant.not_configured')}</strong></div>
        </div>
      ` : ''}

      <div class="card" style="margin-top:16px;display:flex;flex-direction:column;height:calc(100vh - 280px);max-height:700px">
        <div id="chat-messages" class="card__body" style="flex:1;overflow-y:auto;padding:16px 20px"></div>
        <div style="padding:12px 20px 16px;border-top:1px solid var(--border);display:flex;gap:10px">
          <input class="input" id="chat-input" type="text" placeholder="${t('assistant.placeholder')}" style="flex:1" autocomplete="off" ${!aiConfigured ? 'disabled' : ''}>
          <button class="btn btn--primary" id="chat-send-btn" ${!aiConfigured ? 'disabled' : ''}>${t('assistant.send')}</button>
        </div>
      </div>
    </div>
  `;
  } catch (e) {
    container.innerHTML = `<div class="empty" style="min-height:60vh"><div class="empty__art">⚠️</div><div class="empty__title">Render Error</div><div class="empty__text">${e.message}</div></div>`;
    console.error('[assistant] render error:', e);
  }

  renderMessages();

  document.getElementById('chat-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(e.target.value);
    }
  });

  document.getElementById('chat-send-btn')?.addEventListener('click', () => {
    const input = document.getElementById('chat-input');
    sendMessage(input.value);
  });

  document.getElementById('clear-chat-btn')?.addEventListener('click', () => {
    messages = [];
    update(s => { s.ai.messages = []; }, { type: 'ai-clear' });
    renderMessages();
  });

  container.addEventListener('click', e => {
    const btn = e.target.closest('[data-suggestion]');
    if (btn) {
      const prompts = {
        analyze: 'Analyze my budget and tell me where I can save.',
        optimize: 'Optimize my shopping list for this week.',
        deals: 'Find the best deals on my watchlist.',
        meals: 'Suggest three dinners using what is on my list.',
      };
      sendMessage(prompts[btn.dataset.suggestion] || btn.textContent);
    }
  });

  return () => {
    if (abortController) abortController.abort();
  };
}