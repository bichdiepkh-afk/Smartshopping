/* ============================================================
   Shopping History page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update, nextId } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

let searchTerm = '';
let filterCategory = 'all';
const CATEGORIES = ['groceries', 'dining', 'household', 'transport', 'health', 'entertainment', 'other'];

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;
  const transactions = state.transactions || [];

  function fmt(amount) {
    return Money.formatMoney(amount, currency, locale);
  }

  function renderHistory() {
    const monthlyBudget = state.budget?.total ? Money.displayValue(state.budget.total, currency, rates) : 0;

    let filtered = transactions;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(tx =>
        (tx.store || '').toLowerCase().includes(q) ||
        (tx.note || '').toLowerCase().includes(q) ||
        (tx.category || '').toLowerCase().includes(q)
      );
    }
    if (filterCategory !== 'all') {
      filtered = filtered.filter(tx => tx.category === filterCategory);
    }

    const now = new Date();
    const monthTx = filtered.filter(tx => {
      const d = new Date(tx.date);
      return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
    });
    const monthTotal = Money.sumMoney(monthTx.map(t => t.money), currency, rates);
    const totalAll = Money.sumMoney(filtered.map(t => t.money), currency, rates);
    const usagePct = monthlyBudget > 0 ? (monthTotal / monthlyBudget) * 100 : 0;
    const balance = monthlyBudget - monthTotal;

    const historyEl = document.getElementById('history-list');
    if (!historyEl) return;

    // Group by month
    const groups = {};
    for (const tx of filtered) {
      const key = Money.monthKey(new Date(tx.date));
      if (!groups[key]) groups[key] = { key, transactions: [], total: 0 };
      groups[key].transactions.push(tx);
      groups[key].total += Money.displayValue(tx.money, currency, rates);
    }

    const sortedGroups = Object.values(groups).sort((a, b) => b.key.localeCompare(a.key));

    historyEl.innerHTML = filtered.length === 0 ? `
      <div class="empty" style="padding:40px 20px">
        <div class="empty__art">📜</div>
        <div class="empty__title">${t('history.no_transactions')}</div>
      </div>
    ` : sortedGroups.flatMap(group => [
      `<div class="history-group__head">
        <span>${Money.monthLabel(group.key, locale)} (${group.transactions.length} giao dịch)</span>
        <span class="history-group__sum">${fmt(group.total)}</span>
      </div>`,
      ...group.transactions.map(tx => {
        const txAmount = Money.displayValue(tx.money, currency, rates);
        const pct = monthlyBudget > 0 ? (txAmount / monthlyBudget) * 100 : 0;
        return `
          <div class="txn-row" data-tx-id="${tx.id}">
            <div class="store-icon store-icon--${tx.store?.toLowerCase().includes('mart') ? 'supermarket' : 'online'}">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            </div>
            <div class="txn-main">
              <div class="txn-store">${UI.esc(tx.store || '—')}</div>
              <div class="txn-meta">
                <span>${Money.formatDate(tx.date, locale)}</span>
                <span class="chip chip--${tx.category}">${UI.esc(t('categories.'+tx.category) || tx.category)}</span>
                ${tx.note ? `<span>📝 ${UI.esc(tx.note)}</span>` : ''}
              </div>
            </div>
            <div class="txn-amount">
              <div class="txn-total">${fmt(txAmount)}</div>
              <div class="txn-budget">${pct.toFixed(1)}%</div>
            </div>
            <div class="txn-usage">
              <div class="txn-usage__top">
                <span>${pct.toFixed(0)}%</span>
              </div>
              <div class="progress progress--sm">
                <div class="progress__fill ${pct > 90 ? 'progress__fill--danger' : pct > 70 ? 'progress__fill--warning' : 'progress__fill--success'}" style="width:${Math.min(100, pct)}%"></div>
              </div>
            </div>
            <div class="txn-actions">
              <button class="icon-btn" data-edit-tx="${tx.id}" title="${t('common.edit')}">✏️</button>
              <button class="icon-btn danger" data-delete-tx="${tx.id}" title="${t('common.delete')}">🗑️</button>
            </div>
          </div>
        `;
      }),
    ]).join('');

    // Update stats
    const statsEl = document.getElementById('history-stats');
    if (statsEl) {
      statsEl.innerHTML = `
        <div class="monthly-card">
          <div class="monthly-card__head">
            <span class="monthly-card__title">${t('history.monthly_stats')}</span>
          </div>
          <div class="monthly-card__month">${Money.monthLabel(Money.monthKey(), locale)}</div>
          <div class="monthly-card__amount">${fmt(monthTotal)}</div>
          <div class="monthly-card__bar">
            <div class="monthly-card__bar-fill ${usagePct > 90 ? 'is-danger' : usagePct > 70 ? 'is-warning' : ''}" style="width:${Math.min(100, usagePct)}%"></div>
          </div>
          <div class="monthly-card__bar-meta">
            <span>${t('history.total_budget')}: ${fmt(monthlyBudget)}</span>
            <span>${usagePct.toFixed(1)}%</span>
          </div>
          <div class="monthly-card__rows">
            <div class="monthly-row">
              <span>${t('history.total_spent')}</span>
              <strong>${fmt(monthTotal)}</strong>
            </div>
            <div class="monthly-row">
              <span>${t('history.remaining')}</span>
              <strong class="${balance < 0 ? 'is-danger' : 'is-success'}">${fmt(Math.max(0, balance))}</strong>
            </div>
            <div class="monthly-row">
              <span>${t('history.over')}</span>
              <strong class="is-danger">${balance < 0 ? fmt(Math.abs(balance)) : '—'}</strong>
            </div>
          </div>
        </div>
      `;
    }

    const countEl = document.getElementById('history-count');
    if (countEl) countEl.textContent = `${filtered.length} giao dịch`;
  }

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">📜 ${t('nav.history')}</div>
          <h1>${t('history.title')}</h1>
          <p class="page-head__sub">${t('history.subtitle')}</p>
        </div>
        <div class="page-head__actions">
          <button class="btn btn--primary" id="add-tx-btn">+ ${t('history.add_transaction')}</button>
        </div>
      </div>

      ${transactions.length === 0 ? `
        <div class="empty" style="margin-top:20px">
          <div class="empty__art">📜</div>
          <div class="empty__title">${t('history.no_transactions')}</div>
          <div class="empty__text">${t('history.subtitle')}</div>
          <button class="btn btn--primary" id="seed-data-btn" style="margin-top:12px">📥 Tạo dữ liệu mẫu</button>
        </div>
      ` : `
        <div class="history-grid" style="margin-top:16px">
          <div>
            <div class="filter-bar" style="margin-bottom:14px">
              <div style="position:relative;display:flex;align-items:center;flex:1;min-width:0">
                <span style="position:absolute;left:11px;color:var(--text-muted)">🔍</span>
                <input class="input" id="history-search" type="text" placeholder="${t('history.search')}" value="${UI.esc(searchTerm)}" style="padding-left:34px">
              </div>
              <select class="select" id="history-category-filter" style="width:auto">
                <option value="all">${t('history.all_categories')}</option>
                ${CATEGORIES.map(c => `<option value="${c}" ${filterCategory === c ? 'selected' : ''}>${t('categories.'+c) || c}</option>`).join('')}
              </select>
              <span id="history-count" class="filter-bar__count"></span>
            </div>
            <div class="card history-card">
              <div class="card__head" style="padding-bottom:0">
                <div class="card__title">${t('history.title')}</div>
                <div style="display:flex;gap:6px">
                  <button class="btn btn--secondary btn--sm" id="export-csv-btn">${t('history.export_csv')}</button>
                </div>
              </div>
              <div id="history-list" class="card__body" style="padding:0"></div>
            </div>
          </div>
          <div id="history-stats"></div>
        </div>
      `}
    </div>
  `;

  if (transactions.length === 0) {
    document.getElementById('seed-data-btn')?.addEventListener('click', async () => {
      try {
        const seedMod = await import('../seed.js');
        const seed = seedMod.createSeed();
        update(s => {
          s.transactions = seed.transactions;
          s.budget = seed.budget;
        }, { type: 'seed' });
        UI.toast(t('common.success'));
        render(container);
      } catch (e) {
        UI.toast(t('common.error'), 'error');
      }
    });
    return () => {};
  }

  renderHistory();

  document.getElementById('add-tx-btn')?.addEventListener('click', () => showTxModal());
  document.getElementById('history-search')?.addEventListener('input', e => {
    searchTerm = e.target.value;
    renderHistory();
  });
  document.getElementById('history-category-filter')?.addEventListener('change', e => {
    filterCategory = e.target.value;
    renderHistory();
  });
  document.getElementById('export-csv-btn')?.addEventListener('click', () => {
    const csvRows = [['Date', 'Store', 'Category', 'Amount', 'Currency', 'Note']];
    for (const tx of state.transactions) {
      csvRows.push([tx.date, tx.store, tx.category, tx.money?.amount, tx.money?.currency, tx.note]);
    }
    UI.downloadFile('shopping-history.csv', csvRows.map(r => r.map(c => `"${String(c || '').replace(/"/g, '""')}"`).join(',')).join('\r\n'));
    UI.toast(t('common.success'));
  });

  container.addEventListener('click', e => {
    const editBtn = e.target.closest('[data-edit-tx]');
    if (editBtn) {
      const id = editBtn.dataset.editTx;
      const tx = state.transactions.find(t => t.id === id);
      if (tx) showTxModal(tx);
      return;
    }
    const deleteBtn = e.target.closest('[data-delete-tx]');
    if (deleteBtn) {
      const id = deleteBtn.dataset.deleteTx;
      UI.confirmDialog({ title: t('history.confirm_delete'), message: '' }).then(confirmed => {
        if (confirmed) {
          update(s => {
            s.transactions = s.transactions.filter(t => t.id !== id);
          }, { type: 'history-delete' });
          renderHistory();
          UI.toast(t('common.success'));
        }
      });
    }
  });

  function showTxModal(existing) {
    const isEdit = !!existing;
    const title = isEdit ? t('history.edit_transaction') : t('history.add_transaction');

    const body = `
      <div class="form-grid">
        <div class="field">
          <label class="field__label">${t('history.date')}</label>
          <input class="input" id="tx-date" type="date" value="${existing ? new Date(existing.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]}">
        </div>
        <div class="field">
          <label class="field__label">${t('history.store')}</label>
          <input class="input" id="tx-store" value="${UI.esc(existing?.store || '')}">
        </div>
        <div class="field">
          <label class="field__label">${t('history.category')}</label>
          <select class="select" id="tx-category">
            ${CATEGORIES.map(c => `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${t('categories.'+c) || c}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field__label">${t('history.amount')}</label>
          <input class="input" id="tx-amount" type="number" min="0" step="1000" value="${existing?.money?.amount || ''}">
        </div>
        <div class="field">
          <label class="field__label">${t('common.currency')}</label>
          <select class="select" id="tx-currency">
            ${Money.CURRENCIES.map(c => `<option value="${c.code}" ${existing?.money?.currency === c.code || c.code === 'VND' ? 'selected' : ''}>${c.code}</option>`).join('')}
          </select>
        </div>
        <div class="field field--full">
          <label class="field__label">${t('history.note')}</label>
          <input class="input" id="tx-note" value="${UI.esc(existing?.note || '')}">
        </div>
      </div>
    `;

    UI.openModal({
      title,
      size: 'md',
      body,
      footer: `
        <button class="btn btn--secondary" data-modal-close>${t('common.cancel')}</button>
        <button class="btn btn--primary" id="save-tx-btn">${t('common.save')}</button>
      `,
      onMount: (dialog, close) => {
        document.getElementById('save-tx-btn').addEventListener('click', () => {
          const date = document.getElementById('tx-date').value;
          const store = document.getElementById('tx-store').value.trim();
          const cat = document.getElementById('tx-category').value;
          const amount = parseFloat(document.getElementById('tx-amount').value);
          const curr = document.getElementById('tx-currency').value;
          const note = document.getElementById('tx-note').value.trim();
          if (!store || !amount) { UI.toast(t('common.error'), 'error'); return; }

          if (isEdit && existing) {
            update(s => {
              const tx = s.transactions.find(t => t.id === existing.id);
              if (tx) {
                tx.date = new Date(date).toISOString(); tx.store = store; tx.category = cat;
                tx.money = { amount, currency: curr, rate: Money.rateFor(curr, rates) };
                tx.note = note;
              }
            }, { type: 'history-update' });
          } else {
            update(s => {
              s.transactions.push({
                id: nextId('t'), date: new Date(date).toISOString(), store, category: cat,
                money: { amount, currency: curr, rate: Money.rateFor(curr, rates) }, note,
              });
            }, { type: 'history-add' });
          }
          close();
          renderHistory();
          UI.toast(t('common.success'));
        });
        requestAnimationFrame(() => document.getElementById('tx-store').focus());
      },
    });
  }

  return () => {};
}