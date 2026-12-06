/* ============================================================
   Budget Manager page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update, nextId } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

const CATEGORIES = ['groceries', 'dining', 'household', 'transport', 'health', 'entertainment', 'other'];
const CATEGORY_ICONS = { groceries: '🛒', dining: '🍽️', household: '🏠', transport: '🚗', health: '💊', entertainment: '🎬', other: '📦' };

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;
  const budget = state.budget;
  const transactions = state.transactions || [];

  function fmt(amount) {
    return Money.formatMoney(amount, currency, locale);
  }

  function calculateSpentByCategory() {
    const totals = {};
    for (const tx of transactions) {
      const cat = tx.category || 'other';
      totals[cat] = (totals[cat] || 0) + Money.displayValue(tx.money, currency, rates);
    }
    return totals;
  }

  function renderBudget() {
    const totalAllocated = budget?.total ? Money.displayValue(budget.total, currency, rates) : 0;
    const spentByCat = calculateSpentByCategory();
    const totalSpent = Object.values(spentByCat).reduce((s, v) => s + v, 0);
    const usagePct = totalAllocated > 0 ? Math.min(100, (totalSpent / totalAllocated) * 100) : 0;
    const remaining = totalAllocated - totalSpent;

    const mainEl = document.getElementById('budget-main');
    if (!mainEl) return;

    mainEl.innerHTML = `
      <div class="budget-plan-card">
        <div class="budget-plan-card__label">${t('budget.total_budget')}</div>
        <div class="budget-plan-card__amount">${fmt(totalAllocated)}</div>
        <div class="budget-plan-card__meta">${t('budget.month')}: ${Money.monthLabel(Money.monthKey(), locale)}</div>
        <div class="budget-plan-card__bar">
          <div class="budget-plan-card__bar-fill ${usagePct > 90 ? 'is-danger' : usagePct > 70 ? 'is-warning' : ''}" style="width:${usagePct}%"></div>
        </div>
        <div class="budget-plan-card__legend">
          <span>${t('budget.spent')}: ${fmt(totalSpent)}</span>
          <span>${t('budget.remaining')}: ${fmt(Math.max(0, remaining))}</span>
          ${remaining < 0 ? `<span style="color:#ff9d9f">${t('budget.over')}: ${fmt(Math.abs(remaining))}</span>` : ''}
        </div>
      </div>

      <div class="card" style="margin-top:16px">
        <div class="card__head">
          <div class="card__title">${t('budget.category_budgets')}</div>
          <button class="btn btn--primary btn--sm" id="add-cat-btn">+ ${t('budget.add_category')}</button>
        </div>
        <div class="card__body" style="padding-top:0">
          <div class="cat-budget-list">
            ${CATEGORIES.map(cat => {
              const limit = budget?.allocations?.[cat] ? Money.displayValue(budget.allocations[cat], currency, rates) : 0;
              const spent = spentByCat[cat] || 0;
              const pct = limit > 0 ? Math.min(100, (spent / limit) * 100) : 0;
              return `
                <div class="cat-budget-row">
                  <div class="cat-budget-row__icon" style="background:var(--primary-soft);color:var(--primary)">${CATEGORY_ICONS[cat] || '📦'}</div>
                  <div>
                    <div class="cat-budget-row__name">${t('categories.'+cat) || cat}</div>
                    <div class="cat-budget-row__sub">${t('budget.budget_limit')}: ${fmt(limit)}</div>
                  </div>
                  <div class="cat-budget-row__bar">
                    <div class="cat-budget-row__values">
                      <span>${t('budget.spent')}: ${fmt(spent)}</span>
                      <span>${pct.toFixed(0)}%</span>
                    </div>
                    <div class="progress">
                      <div class="progress__fill ${pct > 90 ? 'progress__fill--danger' : pct > 70 ? 'progress__fill--warning' : 'progress__fill--success'}" style="width:${pct}%"></div>
                    </div>
                  </div>
                  <div class="cat-budget-row__amount">
                    ${fmt(spent)}
                    <span>${t('budget.remaining')}: ${fmt(Math.max(0, limit - spent))}</span>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>

      <div class="card" style="margin-top:16px">
        <div class="card__head">
          <div class="card__title">${t('budget.history')}</div>
        </div>
        <div class="card__body">
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>${t('budget.month')}</th>
                  <th>${t('budget.total_budget')}</th>
                  <th>${t('budget.spent')}</th>
                  <th>${t('budget.remaining')}</th>
                  <th>${t('budget.usage')}</th>
                </tr>
              </thead>
              <tbody>
                ${(budget?.budgetHistory || []).map(h => {
                  const hTotal = Money.displayValue(h.total, currency, rates);
                  const hSpent = 0; // We don't have historical spent per month easily
                  return `<tr>
                    <td>${UI.esc(h.month)}</td>
                    <td class="num">${fmt(hTotal)}</td>
                    <td class="num">—</td>
                    <td class="num">—</td>
                    <td class="num">—</td>
                  </tr>`;
                }).join('')}
                <tr class="is-current">
                  <td><strong>${Money.monthLabel(Money.monthKey(), locale)}</strong></td>
                  <td class="num"><strong>${fmt(totalAllocated)}</strong></td>
                  <td class="num"><strong>${fmt(totalSpent)}</strong></td>
                  <td class="num"><strong>${fmt(Math.max(0, remaining))}</strong></td>
                  <td class="num"><strong>${usagePct.toFixed(1)}%</strong></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">💰 ${t('nav.budget')}</div>
          <h1>${t('budget.title')}</h1>
          <p class="page-head__sub">${t('budget.subtitle')}</p>
        </div>
        <div class="page-head__actions">
          <button class="btn btn--primary" id="edit-budget-btn">✏️ ${t('budget.edit_budget')}</button>
        </div>
      </div>
      <div id="budget-main"></div>
    </div>
  `;

  renderBudget();

  document.getElementById('edit-budget-btn').addEventListener('click', () => {
    const total = budget?.total ? Money.displayValue(budget.total, currency, rates) : 0;
    UI.openModal({
      title: t('budget.edit_budget'),
      body: `
        <div class="form-grid">
          <div class="field field--full">
            <label class="field__label">${t('budget.total_budget')}</label>
            <input class="input" id="edit-total-budget" type="number" min="0" value="${total}">
          </div>
          ${CATEGORIES.map(cat => {
            const limit = budget?.allocations?.[cat] ? Money.displayValue(budget.allocations[cat], currency, rates) : 0;
            return `
              <div class="field">
                <label class="field__label">${CATEGORY_ICONS[cat]} ${t('categories.'+cat) || cat}</label>
                <input class="input" type="number" min="0" data-cat-limit="${cat}" value="${limit}">
              </div>
            `;
          }).join('')}
        </div>
      `,
      footer: `
        <button class="btn btn--secondary" data-modal-close>${t('common.cancel')}</button>
        <button class="btn btn--primary" id="save-budget-btn">${t('common.save')}</button>
      `,
      onMount: (dialog, close) => {
        document.getElementById('save-budget-btn').addEventListener('click', () => {
          const newTotal = parseFloat(document.getElementById('edit-total-budget').value) || 0;
          const allocations = {};
          document.querySelectorAll('[data-cat-limit]').forEach(el => {
            const val = parseFloat(el.value) || 0;
            allocations[el.dataset.catLimit] = { amount: val, currency: 'VND', rate: Money.rateFor('VND', rates) };
          });
          update(s => {
            s.budget.total = { amount: newTotal, currency: 'VND', rate: Money.rateFor('VND', rates) };
            s.budget.allocations = allocations;
          }, { type: 'budget-update' });
          close();
          renderBudget();
          UI.toast(t('common.success'));
        });
      },
    });
  });

  document.getElementById('add-cat-btn')?.addEventListener('click', () => {
    UI.openModal({
      title: t('budget.add_category'),
      body: `
        <div class="form-grid">
          <div class="field field--full">
            <label class="field__label">${t('budget.category_name')}</label>
            <input class="input" id="new-cat-name">
          </div>
          <div class="field field--full">
            <label class="field__label">${t('budget.budget_limit')}</label>
            <input class="input" id="new-cat-limit" type="number" min="0">
          </div>
        </div>
      `,
      footer: `
        <button class="btn btn--secondary" data-modal-close>${t('common.cancel')}</button>
        <button class="btn btn--primary" id="save-new-cat-btn">${t('common.save')}</button>
      `,
      onMount: (dialog, close) => {
        document.getElementById('save-new-cat-btn').addEventListener('click', () => {
          const name = document.getElementById('new-cat-name').value.trim().toLowerCase();
          const limit = parseFloat(document.getElementById('new-cat-limit').value) || 0;
          if (!name) return;
          update(s => {
            s.budget.allocations[name] = { amount: limit, currency: 'VND', rate: Money.rateFor('VND', rates) };
          }, { type: 'budget-add-category' });
          close();
          renderBudget();
          UI.toast(t('common.success'));
        });
      },
    });
  });

  return () => {};
}