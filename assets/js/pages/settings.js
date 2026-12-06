/* ============================================================
   Settings page
   ============================================================ */
import { t, getCurrentLang, setLanguage, onLanguageChange } from '../i18n.js';
import { state, update, resetState, exportState, importState } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;
  const settings = state.settings;
  const user = state.user;

  function renderSettings() {
    const mainEl = document.getElementById('settings-main');
    if (!mainEl) return;

    mainEl.innerHTML = `
      <div class="settings-grid">
        <div>
          <div class="card">
            <div class="card__head">
              <div class="card__title">🌐 ${t('settings.language')}</div>
            </div>
            <div class="card__body">
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.language')}</div>
                  <div class="setting-row__desc">${t('settings.language_desc')}</div>
                </div>
                <div class="setting-row__control">
                  <select class="select" id="lang-select">
                    <option value="vi" ${lang === 'vi' ? 'selected' : ''}>Tiếng Việt</option>
                    <option value="en" ${lang === 'en' ? 'selected' : ''}>English</option>
                    <option value="ja" ${lang === 'ja' ? 'selected' : ''}>日本語</option>
                    <option value="ko" ${lang === 'ko' ? 'selected' : ''}>한국어</option>
                    <option value="zh" ${lang === 'zh' ? 'selected' : ''}>中文</option>
                    <option value="fr" ${lang === 'fr' ? 'selected' : ''}>Français</option>
                    <option value="es" ${lang === 'es' ? 'selected' : ''}>Español</option>
                    <option value="de" ${lang === 'de' ? 'selected' : ''}>Deutsch</option>
                    <option value="th" ${lang === 'th' ? 'selected' : ''}>ไทย</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">💰 ${t('settings.currency')}</div>
            </div>
            <div class="card__body">
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.currency')}</div>
                  <div class="setting-row__desc">${t('settings.currency_desc')}</div>
                </div>
                <div class="setting-row__control">
                  <select class="select" id="currency-select">
                    ${Money.CURRENCIES.map(c => `<option value="${c.code}" ${currency === c.code ? 'selected' : ''}>${c.code} — ${t('currency_names.'+c.code) || c.name}</option>`).join('')}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">🎨 ${t('settings.theme')}</div>
            </div>
            <div class="card__body">
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.theme')}</div>
                  <div class="setting-row__desc">${t('settings.theme_desc')}</div>
                </div>
                <div class="setting-row__control">
                  <div class="theme-options">
                    <button class="theme-option ${settings.theme === 'light' ? 'is-active' : ''}" data-theme="light">
                      <div class="theme-option__preview"></div>
                      <div class="theme-option__label">☀️ ${t('settings.theme_light')}</div>
                    </button>
                    <button class="theme-option ${settings.theme === 'dark' ? 'is-active' : ''}" data-theme="dark">
                      <div class="theme-option__preview" style="background:#080d19;border-color:#1f2a41"></div>
                      <div class="theme-option__label">🌙 ${t('settings.theme_dark')}</div>
                    </button>
                    <button class="theme-option ${settings.theme === 'system' ? 'is-active' : ''}" data-theme="system">
                      <div class="theme-option__preview" style="background:linear-gradient(115deg,#f4f6fb 0 50%,#080d19 50% 100%)"></div>
                      <div class="theme-option__label">💻 ${t('settings.theme_system')}</div>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">📊 ${t('settings.rates')}</div>
            </div>
            <div class="card__body">
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.rates')}</div>
                  <div class="setting-row__desc">${t('settings.rates_desc')}</div>
                </div>
                <div class="setting-row__control">
                  <button class="btn btn--secondary btn--sm" id="fetch-rates-btn">${t('settings.rates_fetch')}</button>
                </div>
              </div>
              ${state.rates?.updatedAt ? `<p style="font-size:10.5px;color:var(--text-muted);margin-top:4px">${t('settings.rates_updated', { time: Money.formatDateTime(state.rates.updatedAt, locale) })}</p>` : ''}
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">🤖 ${t('settings.ai')}</div>
            </div>
            <div class="card__body">
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.ai_consent')}</div>
                  <div class="setting-row__desc">${t('settings.ai_consent_desc')}</div>
                </div>
                <div class="setting-row__control">
                  <label class="switch" style="display:inline-flex;align-items:center;gap:8px">
                    <input type="checkbox" ${settings.aiConsent !== false ? 'checked' : ''} id="ai-consent-toggle">
                    <span class="switch-track" style="display:inline-block;width:38px;height:22px;border-radius:999px;background:var(--bg-muted);position:relative;cursor:pointer">
                      <span style="content:'';position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:#fff;transition:transform .18s ease;transform:${settings.aiConsent !== false ? 'translateX(16px)' : 'none'}"></span>
                    </span>
                  </label>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div class="card">
            <div class="card__head">
              <div class="card__title">👤 ${t('settings.account')}</div>
            </div>
            <div class="card__body">
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.name')}</div>
                </div>
                <div class="setting-row__control">
                  <strong>${UI.esc(user?.name || 'User')}</strong>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.email')}</div>
                </div>
                <div class="setting-row__control">
                  <strong>${UI.esc(user?.email || 'user@example.com')}</strong>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.plan')}</div>
                </div>
                <div class="setting-row__control">
                  <span class="badge badge--primary">${UI.esc(user?.plan || 'Free')}</span>
                </div>
              </div>
              <div class="setting-row">
                <div class="setting-row__main">
                  <div class="setting-row__title">${t('settings.joined')}</div>
                </div>
                <div class="setting-row__control">
                  <strong>${UI.esc(user?.joined || '2025-01-01')}</strong>
                </div>
              </div>
            </div>
          </div>

          <div class="card" style="margin-top:16px">
            <div class="card__head">
              <div class="card__title">🛡️ ${t('settings.export_data')}</div>
            </div>
            <div class="card__body">
              <div class="data-stats">
                <div class="data-stat">
                  <div class="data-stat__value">${state.transactions?.length || 0}</div>
                  <div class="data-stat__label">${t('history.title')}</div>
                </div>
                <div class="data-stat">
                  <div class="data-stat__value">${state.products?.length || 0}</div>
                  <div class="data-stat__label">${t('products.title')}</div>
                </div>
                <div class="data-stat">
                  <div class="data-stat__value">${(state.lists || []).reduce((s, l) => s + l.items.length, 0)}</div>
                  <div class="data-stat__label">${t('list.title')}</div>
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button class="btn btn--secondary btn--sm" id="export-data-btn">📥 ${t('settings.export_data')}</button>
                <button class="btn btn--secondary btn--sm" id="import-data-btn">📤 ${t('settings.import_data')}</button>
                <button class="btn btn--danger btn--sm" id="reset-data-btn">🗑️ ${t('settings.reset_data')}</button>
              </div>
              <input type="file" id="import-file-input" accept=".json" style="display:none">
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
          <div class="page-head__eyebrow">⚙️ ${t('nav.settings')}</div>
          <h1>${t('settings.title')}</h1>
          <p class="page-head__sub">${t('settings.subtitle')}</p>
        </div>
      </div>
      <div id="settings-main"></div>
    </div>
  `;

  renderSettings();

  document.getElementById('lang-select')?.addEventListener('change', e => {
    setLanguage(e.target.value);
    UI.toast(t('settings.saved'));
    // Reload page content in new language
    render(container);
  });

  document.getElementById('currency-select')?.addEventListener('change', e => {
    update(s => { s.settings.currency = e.target.value; }, { type: 'settings-currency' });
    UI.toast(t('settings.saved'));
    renderSettings();
  });

  document.querySelectorAll('[data-theme]').forEach(btn => {
    btn.addEventListener('click', () => {
      const theme = btn.dataset.theme;
      document.documentElement.setAttribute('data-theme', theme === 'system'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : theme);
      update(s => { s.settings.theme = theme; }, { type: 'settings-theme' });
      document.querySelectorAll('[data-theme]').forEach(b => b.classList.toggle('is-active', b === btn));
      UI.toast(t('settings.saved'));
    });
  });

  document.getElementById('fetch-rates-btn')?.addEventListener('click', async () => {
    const btn = document.getElementById('fetch-rates-btn');
    btn.disabled = true;
    btn.textContent = t('common.loading');
    const result = await (await import('../store.js')).refreshRates({ force: true });
    btn.disabled = false;
    btn.textContent = t('settings.rates_fetch');
    if (result.ok) {
      UI.toast(t('common.success'));
      renderSettings();
    } else {
      UI.toast(t('common.error'), 'error');
    }
  });

  document.getElementById('ai-consent-toggle')?.addEventListener('change', e => {
    update(s => { s.settings.aiConsent = e.target.checked; }, { type: 'settings-ai' });
  });

  document.getElementById('export-data-btn')?.addEventListener('click', () => {
    const data = exportState();
    UI.downloadFile('smart-shopping-backup.json', data);
    UI.toast(t('common.success'));
  });

  document.getElementById('import-data-btn')?.addEventListener('click', () => {
    document.getElementById('import-file-input').click();
  });

  document.getElementById('import-file-input')?.addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        importState(evt.target.result);
        UI.toast(t('common.success'));
      } catch (err) {
        UI.toast(t('common.error') + ': ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  });

  document.getElementById('reset-data-btn')?.addEventListener('click', () => {
    UI.confirmDialog({ title: t('settings.reset_confirm'), confirmLabel: t('common.yes'), danger: true }).then(confirmed => {
      if (confirmed) {
        resetState();
        UI.toast(t('common.success'));
        render(container);
      }
    });
  });

  return () => {};
}