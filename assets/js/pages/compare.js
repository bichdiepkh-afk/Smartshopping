/* ============================================================
   Price Comparison page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update, nextId } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

let productName = '';
let baseCurrency = 'VND';
let stores = [];

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;

  function fmt(amount, curr) {
    return Money.formatMoney(amount, curr || currency, locale);
  }

  function renderResults() {
    const resultsEl = document.getElementById('compare-results');
    if (!resultsEl) return;

    if (stores.length < 2) {
      resultsEl.innerHTML = `
        <div class="empty">
          <div class="empty__art">⚖️</div>
          <div class="empty__title">${t('compare.empty_title')}</div>
          <div class="empty__text">${t('compare.empty_text')}</div>
        </div>`;
      return;
    }

    const converted = stores.map(s => {
      const convertedAmount = Money.convert(s.price, Money.rateFor(s.currency, rates), Money.rateFor(baseCurrency, rates));
      return { ...s, convertedAmount };
    });

    const sorted = [...converted].sort((a, b) => a.convertedAmount - b.convertedAmount);
    const lowest = sorted[0].convertedAmount;
    const highest = sorted[sorted.length - 1].convertedAmount;
    const avg = sorted.reduce((s, st) => s + st.convertedAmount, 0) / sorted.length;

    resultsEl.innerHTML = `
      <div class="summary-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-bottom:18px">
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('compare.lowest_price')}</span>
            <span class="stat-card__icon stat-card__icon--green">🏆</span>
          </div>
          <div class="stat-card__value stat-card__value--sm">${fmt(lowest, baseCurrency)}</div>
          <div class="stat-card__meta">${UI.esc(sorted[0].store)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('compare.price_spread')}</span>
            <span class="stat-card__icon stat-card__icon--amber">📊</span>
          </div>
          <div class="stat-card__value stat-card__value--sm">${fmt(highest - lowest, baseCurrency)}</div>
          <div class="stat-card__meta">${((highest - lowest) / lowest * 100).toFixed(1)}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('compare.average_price')}</span>
            <span class="stat-card__icon stat-card__icon--purple">📈</span>
          </div>
          <div class="stat-card__value stat-card__value--sm">${fmt(avg, baseCurrency)}</div>
        </div>
      </div>

      <div style="border:1px solid var(--border);border-radius:12px;overflow:hidden">
        ${sorted.map((s, i) => `
          <div style="display:flex;align-items:center;gap:16px;padding:14px 18px;border-bottom:1px solid var(--border);background:${i === 0 ? 'var(--success-soft)' : ''}">
            <span style="font-weight:700;color:${i === 0 ? 'var(--success)' : 'var(--text-muted)'};min-width:24px">#${i+1}</span>
            <div style="flex:1">
              <div style="font-weight:600">${UI.esc(s.store)}</div>
              <div style="font-size:11px;color:var(--text-muted)">${t('compare.currency')}: ${UI.esc(s.currency)}</div>
            </div>
            <div style="text-align:right">
              <div style="font-size:20px;font-weight:700;color:${i === 0 ? 'var(--success)' : 'var(--text)'};font-variant-numeric:tabular-nums">${fmt(s.convertedAmount, baseCurrency)}</div>
              <div style="font-size:11px;color:var(--text-muted)">${fmt(s.price, s.currency)}</div>
            </div>
            ${i === 0 ? `<span class="badge badge--success">${t('compare.best_value')}</span>` : `<span class="badge badge--neutral">${t('compare.savings')}: ${fmt(s.convertedAmount - lowest, baseCurrency)}</span>`}
          </div>
        `).join('')}
      </div>
    `;
  }

  function renderStores() {
    const listEl = document.getElementById('compare-stores');
    if (!listEl) return;
    listEl.innerHTML = stores.length === 0 ? '' : stores.map(s => `
      <div class="offer-card" style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--border)">
        <div style="flex:1">
          <div style="font-weight:600">${UI.esc(s.store)}</div>
          <div style="font-size:11px;color:var(--text-muted)">${fmt(s.price, s.currency)}</div>
        </div>
        <button class="icon-btn danger" data-remove-store="${s.id}">🗑️</button>
      </div>
    `).join('');
  }

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">⚖️ ${t('nav.compare')}</div>
          <h1>${t('compare.title')}</h1>
          <p class="page-head__sub">${t('compare.subtitle')}</p>
        </div>
      </div>

      <div style="display:grid;grid-template-columns:380px 1fr;gap:20px;align-items:start">
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('compare.product_name')}</div>
          </div>
          <div class="card__body">
            <label class="field__label">${t('compare.product_name')}</label>
            <input class="input" id="compare-product-name" value="${UI.esc(productName)}" style="margin-bottom:12px">
            <label class="field__label">${t('compare.base_currency')}</label>
            <select class="select" id="compare-base-currency">
              ${Money.CURRENCIES.map(c => `<option value="${c.code}" ${baseCurrency === c.code ? 'selected' : ''}>${c.code} — ${t('currency_names.'+c.code) || c.code}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('compare.add_store')}</div>
          </div>
          <div class="card__body">
            <div style="display:grid;grid-template-columns:1fr 1fr 1fr auto;gap:10px">
              <input class="input" id="store-name" placeholder="${t('compare.store_name')}">
              <div style="position:relative">
                <input class="input" id="store-price" type="number" min="0" placeholder="${t('compare.price')}" style="padding-right:50px">
                <span style="position:absolute;right:10px;top:50%;transform:translateY(-50%);font-size:11px;color:var(--text-muted)">VND</span>
              </div>
              <select class="select" id="store-currency">
                ${Money.CURRENCIES.map(c => `<option value="${c.code}" ${c.code === 'VND' ? 'selected' : ''}>${c.code}</option>`).join('')}
              </select>
              <button class="btn btn--primary" id="add-store-btn">+ ${t('compare.add_store')}</button>
            </div>
          </div>
        </div>
      </div>

      <div id="compare-stores" style="margin-top:16px"></div>
      <div id="compare-results" style="margin-top:16px"></div>

      <div class="card" style="margin-top:16px">
        <div class="card__head">
          <div class="card__title">${t('compare.rates')}</div>
          <button class="btn btn--secondary btn--sm" id="reset-rates-btn">${t('compare.reset_rates')}</button>
        </div>
        <div class="card__body">
          <p style="font-size:11px;color:var(--text-muted);margin-bottom:12px">${t('compare.rate_note')}</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:8px">
            ${Money.CURRENCIES.filter(c => c.code !== 'USD').map(c => `
              <div style="display:flex;align-items:center;gap:6px">
                <span style="min-width:40px;font-weight:600;font-size:11px">${UI.esc(c.code)}</span>
                <input class="input input--sm" type="number" step="any" min="0" data-rate-input="${c.code}" value="${Money.rateFor(c.code, rates)}" style="text-align:right">
              </div>
            `).join('')}
          </div>
          <button class="btn btn--primary btn--sm" id="save-rates-btn" style="margin-top:12px">${t('compare.save_rates')}</button>
        </div>
      </div>
    </div>
  `;

  renderStores();
  renderResults();

  document.getElementById('compare-product-name').addEventListener('input', e => {
    productName = e.target.value;
    renderResults();
  });
  document.getElementById('compare-base-currency').addEventListener('change', e => {
    baseCurrency = e.target.value;
    renderResults();
  });
  document.getElementById('add-store-btn').addEventListener('click', () => {
    const name = document.getElementById('store-name').value.trim();
    const price = parseFloat(document.getElementById('store-price').value);
    const curr = document.getElementById('store-currency').value;
    if (!name || !price) { UI.toast(t('common.error'), 'error'); return; }
    stores.push({ id: nextId('s'), store: name, price, currency: curr });
    document.getElementById('store-name').value = '';
    document.getElementById('store-price').value = '';
    emit({ type: 'compare-update' });
    renderStores();
    renderResults();
    UI.toast(t('common.success'));
  });

  container.addEventListener('click', e => {
    const removeBtn = e.target.closest('[data-remove-store]');
    if (removeBtn) {
      const id = removeBtn.dataset.removeStore;
      stores = stores.filter(s => s.id !== id);
      renderStores();
      renderResults();
    }
  });

  document.getElementById('reset-rates-btn').addEventListener('click', () => {
    update(s => {
      s.rates.rates = { ...Money.FALLBACK_RATES };
    }, { type: 'rates-reset' });
    document.querySelectorAll('[data-rate-input]').forEach(el => {
      el.value = Money.rateFor(el.dataset.rateInput, Money.FALLBACK_RATES);
    });
    UI.toast(t('common.success'));
  });

  document.getElementById('save-rates-btn').addEventListener('click', () => {
    const newRates = { USD: 1 };
    document.querySelectorAll('[data-rate-input]').forEach(el => {
      const val = parseFloat(el.value);
      if (val > 0) newRates[el.dataset.rateInput] = val;
    });
    update(s => {
      s.rates.rates = { ...s.rates.rates, ...newRates };
      s.rates.updatedAt = new Date().toISOString();
    }, { type: 'rates-update' });
    renderResults();
    UI.toast(t('common.success'));
  });

  return () => {};
}