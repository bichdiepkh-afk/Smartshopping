/* ============================================================
   Dashboard page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update, emit } from '../store.js';
import * as Money from '../money.js';
import * as Charts from '../charts.js';
import * as UI from '../ui.js';

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;
  const displayOpts = {};

  function fmt(amount) {
    return Money.formatMoney(amount, currency, locale, displayOpts);
  }

  const budgetTotal = Money.displayValue(state.budget?.total, currency, rates);
  const transactions = state.transactions || [];
  const monthTx = transactions.filter(tx => {
    const d = new Date(tx.date);
    const now = new Date();
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const monthSpent = Money.sumMoney(monthTx.map(t => t.money), currency, rates);
  const remaining = budgetTotal - monthSpent;
  const usagePct = budgetTotal > 0 ? Math.min(100, (monthSpent / budgetTotal) * 100) : 0;
  const itemsToBuy = (state.lists || []).reduce((sum, l) => sum + l.items.filter(i => !i.done).length, 0);

  const recentTx = transactions.slice(-5).reverse();
  const categories = state.budget?.allocations ? Object.keys(state.budget.allocations) : [];

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">📊 ${t('nav.dashboard')}</div>
          <h1>${t('dashboard.greeting', { name: state.user?.name || 'User' })}</h1>
          <p class="page-head__sub">${t('dashboard.greeting_sub')}</p>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('dashboard.total_budget')}</span>
            <span class="stat-card__icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg></span>
          </div>
          <div class="stat-card__value">${fmt(budgetTotal)}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('dashboard.total_spent')}</span>
            <span class="stat-card__icon stat-card__icon--amber"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></span>
          </div>
          <div class="stat-card__value ${monthSpent > budgetTotal ? 'is-danger stat-card__value--sm' : ''}">${fmt(monthSpent)}</div>
          <div class="stat-card__meta">${t('dashboard.month_spent')}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('dashboard.remaining')}</span>
            <span class="stat-card__icon stat-card__icon--green"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></span>
          </div>
          <div class="stat-card__value ${remaining < 0 ? 'is-danger stat-card__value--sm' : ''}">${fmt(Math.max(0, remaining))}</div>
          <div class="stat-card__meta">${remaining < 0 ? t('dashboard.over_budget') : t('dashboard.budget_left')}</div>
        </div>
        <div class="stat-card">
          <div class="stat-card__top">
            <span class="stat-card__label">${t('dashboard.items_to_buy')}</span>
            <span class="stat-card__icon stat-card__icon--purple"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg></span>
          </div>
          <div class="stat-card__value stat-card__value--sm">${itemsToBuy}</div>
          <div class="stat-card__meta">${t('dashboard.items_to_buy')}</div>
        </div>
      </div>

      <div class="dash-hero" style="margin-top:14px">
        <div>
          <div class="dash-hero__eyebrow">${t('dashboard.monthly_overview')}</div>
          <h2>${t('dashboard.month_spent')}: ${fmt(monthSpent)}</h2>
          <p class="dash-hero__sub">${t('dashboard.budget_usage')}: ${UI.esc(usagePct.toFixed(1))}%</p>
          <div class="dash-hero__stats">
            <div class="dash-hero__stat">
              <span>${t('dashboard.total_budget')}</span>
              <strong>${fmt(budgetTotal)}</strong>
            </div>
            <div class="dash-hero__stat">
              <span>${t('dashboard.budget_left')}</span>
              <strong>${fmt(Math.max(0, remaining))}</strong>
            </div>
            <div class="dash-hero__stat">
              <span>${t('dashboard.over_budget')}</span>
              <strong>${remaining < 0 ? fmt(Math.abs(remaining)) : '—'}</strong>
            </div>
          </div>
        </div>
        <div class="dash-hero__ring">
          <div class="ring">
            <svg width="120" height="120" viewBox="0 0 120 120">
              <circle class="ring__track" cx="60" cy="60" r="52" fill="none" stroke-width="10"/>
              <circle class="ring__value ${usagePct > 90 ? 'ring__value--danger' : usagePct > 70 ? 'ring__value--warning' : 'ring__value--success'}" cx="60" cy="60" r="52" fill="none" stroke-width="10" stroke-dasharray="${(usagePct / 100) * 326.73} 326.73" stroke-dashoffset="0"/>
            </svg>
            <div class="ring__label">
              <strong>${usagePct.toFixed(0)}%</strong>
              <span>${t('dashboard.budget_usage')}</span>
            </div>
          </div>
          <div class="dash-hero__ring-note">${t('dashboard.vs_last_month')}</div>
        </div>
      </div>

      <div class="dash-grid" style="margin-top:16px">
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('dashboard.spending_trend')}</div>
          </div>
          <div class="card__body">
            <div id="trend-chart">${Charts.barChart({
              data: (state.meta?.spendingTrend || []).map(d => ({ label: d.label, value: d.value })),
              formatTick: v => Money.formatNumber(v, locale, { notation: 'compact', compactDisplay: 'short' }),
              formatValue: v => Money.formatMoney(v, currency, locale, { compact: true }),
              ariaLabel: t('dashboard.spending_trend')
            })}</div>
          </div>
        </div>
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('dashboard.category_breakdown')}</div>
          </div>
          <div class="card__body">
            <div id="category-chart">
              ${(() => {
                const totals = {};
                for (const tx of transactions) {
                  const cat = tx.category || 'other';
                  totals[cat] = (totals[cat] || 0) + Money.displayValue(tx.money, currency, rates);
                }
                const slices = Object.entries(totals).sort((a,b) => b[1]-a[1]).slice(0,6);
                const total = slices.reduce((s, [,v]) => s+v, 0);
                return Charts.donutChart({
                  slices: slices.map(([k,v]) => ({ label: t('categories.'+k) || k, value: v, formatted: fmt(v) })),
                  centerValue: fmt(total),
                  centerLabel: t('common.total'),
                  ariaLabel: t('dashboard.category_breakdown')
                });
              })()}
            </div>
          </div>
        </div>
      </div>

      ${recentTx.length > 0 ? `
      <div class="dash-bottom" style="margin-top:16px">
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('dashboard.recent_activity')}</div>
          </div>
          <div class="card__body" style="padding-bottom:8px">
            <div class="recent-list">
              ${recentTx.map(tx => `
                <div class="recent-row">
                  <div class="store-icon store-icon--${tx.store?.toLowerCase().includes('mart') ? 'supermarket' : 'online'}">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
                  </div>
                  <div class="recent-row__main">
                    <div class="recent-row__store">${UI.esc(tx.store || '—')}</div>
                    <div class="recent-row__meta">${Money.formatDate(tx.date, locale)} · ${UI.esc(t('categories.'+tx.category) || tx.category)}</div>
                  </div>
                  <div class="recent-row__amount">
                    <div class="recent-row__total">${fmt(Money.displayValue(tx.money, currency, rates))}</div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('dashboard.top_category')}</div>
          </div>
          <div class="card__body">
            <div class="leader-list">
              ${(() => {
                const totals = {};
                for (const tx of transactions) {
                  const cat = tx.category || 'other';
                  totals[cat] = (totals[cat] || 0) + Money.displayValue(tx.money, currency, rates);
                }
                const sorted = Object.entries(totals).sort((a,b) => b[1]-a[1]).slice(0,5);
                const maxVal = sorted.length > 0 ? sorted[0][1] : 1;
                return sorted.map(([cat, val], i) => `
                  <div class="leader-row">
                    <div class="leader-row__rank">${i+1}</div>
                    <div class="leader-row__main">
                      <div class="leader-row__top">
                        <span class="leader-row__name">${UI.esc(t('categories.'+cat) || cat)}</span>
                        <span class="leader-row__pct">${((val/maxVal)*100).toFixed(0)}%</span>
                      </div>
                      <div class="ranked__track"><span class="ranked__fill" style="width:${(val/maxVal)*100}%;background:var(--primary)"></span></div>
                    </div>
                    <div class="leader-row__value">${fmt(val)}</div>
                  </div>
                `).join('');
              })()}
            </div>
          </div>
        </div>
      </div>` : ''}

      ${usagePct > 80 ? `<div class="insight-banner" style="margin-top:16px">
        <div class="insight-banner__icon">⚠️</div>
        <div class="insight-banner__text"><strong>${t('dashboard.alert_budget', { pct: usagePct.toFixed(0) })}</strong></div>
      </div>` : ''}
    </div>
  `;

  return () => { /* cleanup */ };
}