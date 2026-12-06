/* ============================================================
   Analytics page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state } from '../store.js';
import * as Money from '../money.js';
import * as Charts from '../charts.js';
import * as UI from '../ui.js';

let period = 'monthly';

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;
  const transactions = state.transactions || [];

  function fmt(amount) {
    return Money.formatMoney(amount, currency, locale);
  }

  function getPeriodData() {
    const now = new Date();
    let filtered = transactions;

    if (period === 'monthly') {
      filtered = transactions.filter(tx => {
        const d = new Date(tx.date);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      });
    } else if (period === 'yearly') {
      filtered = transactions.filter(tx => new Date(tx.date).getFullYear() === now.getFullYear());
    } else if (period === 'weekly') {
      const weekAgo = new Date(now.getTime() - 7 * 86400000);
      filtered = transactions.filter(tx => new Date(tx.date) >= weekAgo);
    }

    return filtered;
  }

  function renderAnalytics() {
    const data = getPeriodData();
    const totalSpent = Money.sumMoney(data.map(t => t.money), currency, rates);
    const catTotals = {};
    for (const tx of data) {
      const cat = tx.category || 'other';
      catTotals[cat] = (catTotals[cat] || 0) + Money.displayValue(tx.money, currency, rates);
    }

    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const topCat = sortedCats[0] || ['', 0];
    const avgSpent = data.length > 0 ? totalSpent / data.length : 0;
    const maxSpent = sortedCats.length > 0 ? sortedCats[0][1] : 0;

    // Monthly comparison
    const monthData = {};
    for (const tx of transactions) {
      const key = Money.monthKey(new Date(tx.date));
      monthData[key] = (monthData[key] || 0) + Money.displayValue(tx.money, currency, rates);
    }
    const monthKeys = Object.keys(monthData).sort().slice(-12);

    const mainEl = document.getElementById('analytics-main');
    if (!mainEl) return;

    mainEl.innerHTML = `
      <div class="analytics-grid">
        <div>
          <div class="kpi-grid kpi-grid--3">
            <div class="stat-card">
              <div class="stat-card__top">
                <span class="stat-card__label">${t('analytics.total_spent')}</span>
                <span class="stat-card__icon">📊</span>
              </div>
              <div class="stat-card__value">${fmt(totalSpent)}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__top">
                <span class="stat-card__label">${t('analytics.average')}</span>
                <span class="stat-card__icon stat-card__icon--amber">📈</span>
              </div>
              <div class="stat-card__value stat-card__value--sm">${fmt(avgSpent)}</div>
              <div class="stat-card__meta">/${t('analytics.transaction')}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__top">
                <span class="stat-card__label">${t('analytics.highest')}</span>
                <span class="stat-card__icon stat-card__icon--red">🔥</span>
              </div>
              <div class="stat-card__value stat-card__value--sm">${fmt(maxSpent)}</div>
              <div class="stat-card__meta">${UI.esc(t('categories.'+topCat[0]) || topCat[0])}</div>
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">${t('analytics.by_month')}</div>
            </div>
            <div class="card__body" style="padding-bottom:8px">
              <div id="monthly-chart">${Charts.barChart({
                data: monthKeys.map(k => ({ label: Money.monthLabel(k, locale, 'short'), value: monthData[k] || 0 })),
                formatTick: v => Money.formatNumber(v, locale, { notation: 'compact', compactDisplay: 'short' }),
                formatValue: v => Money.formatMoney(v, currency, locale, { compact: true }),
                ariaLabel: t('analytics.by_month')
              })}</div>
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card__head">
              <div class="card__title">${t('analytics.by_category')}</div>
            </div>
            <div class="card__body">
              <div id="category-chart">${Charts.donutChart({
                slices: sortedCats.map(([k, v], i) => ({
                  label: t('categories.'+k) || k,
                  value: v,
                  formatted: fmt(v),
                  color: Charts.CHART_COLORS[i % Charts.CHART_COLORS.length],
                })),
                centerValue: fmt(totalSpent),
                centerLabel: t('common.total'),
                ariaLabel: t('analytics.by_category')
              })}</div>
              <div style="margin-top:12px">${Charts.donutLegend(
                sortedCats.map(([k, v], i) => ({
                  label: t('categories.'+k) || k,
                  formatted: fmt(v),
                  color: Charts.CHART_COLORS[i % Charts.CHART_COLORS.length],
                }))
              )}</div>
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">${t('analytics.insight_average')}</div>
            </div>
            <div class="card__body">
              <div class="insight-tiles">
                <div class="insight-tile">
                  <div class="insight-tile__label">${t('analytics.top_category')}</div>
                  <div class="insight-tile__value">${UI.esc(t('categories.'+topCat[0]) || topCat[0])}</div>
                  <div class="insight-tile__meta">${fmt(topCat[1])} (${totalSpent > 0 ? ((topCat[1]/totalSpent)*100).toFixed(1) : 0}%)</div>
                </div>
                <div class="insight-tile">
                  <div class="insight-tile__label">${t('analytics.total_transactions')}</div>
                  <div class="insight-tile__value">${data.length}</div>
                  <div class="insight-tile__meta">${t('analytics.period')}: ${t('analytics.'+period)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="analytics-bottom" style="margin-top:16px">
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('analytics.trend')}</div>
          </div>
          <div class="card__body">
            <div class="variance-row">
              <span class="variance-row__label">${t('analytics.total_spent')}</span>
              <span class="variance-row__value">${fmt(totalSpent)}</span>
            </div>
            ${sortedCats.slice(0, 5).map(([cat, val]) => `
              <div class="variance-row">
                <span class="variance-row__label">${UI.esc(t('categories.'+cat) || cat)}</span>
                <span class="variance-row__value">${fmt(val)} (${totalSpent > 0 ? ((val/totalSpent)*100).toFixed(1) : 0}%)</span>
              </div>
            `).join('')}
          </div>
        </div>
        <div class="card">
          <div class="card__head">
            <div class="card__title">${t('analytics.top_category_desc')}</div>
          </div>
          <div class="card__body">
            <div class="leader-list">
              ${sortedCats.slice(0, 6).map(([cat, val], i) => `
                <div class="leader-row">
                  <div class="leader-row__rank">${i + 1}</div>
                  <div class="leader-row__main">
                    <div class="leader-row__top">
                      <span class="leader-row__name">${UI.esc(t('categories.'+cat) || cat)}</span>
                      <span class="leader-row__pct">${totalSpent > 0 ? ((val/totalSpent)*100).toFixed(1) : 0}%</span>
                    </div>
                    <div class="ranked__track"><span class="ranked__fill" style="width:${maxSpent > 0 ? (val/maxSpent)*100 : 0}%;background:var(--primary)"></span></div>
                  </div>
                  <div class="leader-row__value">${fmt(val)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">📈 ${t('nav.analytics')}</div>
          <h1>${t('analytics.title')}</h1>
          <p class="page-head__sub">${t('analytics.subtitle')}</p>
        </div>
        <div class="page-head__actions">
          <div class="segmented">
            ${['weekly', 'monthly', 'yearly'].map(p => `
              <button class="segmented__btn ${period === p ? 'is-active' : ''}" data-period="${p}">${t('analytics.' + p)}</button>
            `).join('')}
          </div>
        </div>
      </div>
      <div id="analytics-main"></div>
    </div>
  `;

  renderAnalytics();

  container.addEventListener('click', e => {
    const btn = e.target.closest('[data-period]');
    if (btn) {
      period = btn.dataset.period;
      document.querySelectorAll('[data-period]').forEach(b => b.classList.toggle('is-active', b === btn));
      renderAnalytics();
    }
  });

  return () => {};
}