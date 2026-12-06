/* ============================================================
   APP — Smart Shopping main entry point (single-page, all pages)
   ============================================================ */

import { initI18n, getCurrentLang, setLanguage, t } from './i18n.js';
import { state, update, refreshRates } from './store.js';
import * as Money from './money.js';
import * as UI from './ui.js';

// Statically import all pages so they share the same module context
import * as DashboardPage from './pages/dashboard.js';
import * as ListPage from './pages/list.js';
import * as ProductsPage from './pages/products.js';
import * as ComparePage from './pages/compare.js';
import * as BudgetPage from './pages/budget.js';
import * as AnalyticsPage from './pages/analytics.js';
import * as HistoryPage from './pages/history.js';
import * as AssistantPage from './pages/assistant.js';
import * as SettingsPage from './pages/settings.js';

const PAGES = {
  dashboard: DashboardPage,
  list: ListPage,
  products: ProductsPage,
  compare: ComparePage,
  budget: BudgetPage,
  analytics: AnalyticsPage,
  history: HistoryPage,
  assistant: AssistantPage,
  settings: SettingsPage,
};

let currentPage = null;
let currentCleanup = null;

async function switchPage(name) {
  if (name === currentPage) return;

  // Cleanup previous page
  if (currentCleanup && typeof currentCleanup === 'function') {
    try { currentCleanup(); } catch (e) { console.error('[app] cleanup error:', e); }
  }
  currentCleanup = null;

  const container = document.getElementById('page-content');
  if (!container) return;

  // Show loading
  container.innerHTML = `<div class="boot" style="min-height:60vh"><div class="boot__mark"></div><div class="boot__text">${t('common.loading')}</div></div>`;

  try {
    const page = PAGES[name];
    if (!page || !page.render) throw new Error(`Page "${name}" not found`);

    currentPage = name;
    currentCleanup = await page.render(container);

    // Update active nav
    document.querySelectorAll('.nav-link').forEach(el => {
      el.classList.toggle('is-active', el.dataset.route === name);
    });

    // Update breadcrumb
    const bc = document.getElementById('breadcrumb-current');
    if (bc) bc.textContent = t(`nav.${name}`);

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error('[app] page render error:', err);
    container.innerHTML = `<div class="empty" style="min-height:60vh"><div class="empty__art">⚠️</div><div class="empty__title">${t('common.error')}</div><div class="empty__text">${err.message || 'Unknown error'}</div></div>`;
  }
}

async function main() {
  await initI18n();

  // Apply saved theme
  const theme = state.settings?.theme || 'light';
  if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
    document.documentElement.setAttribute('data-theme', 'dark');
  }

  const appEl = document.getElementById('app');
  if (!appEl) return;

  // Set up initial route from hash
  const initialRoute = (window.location.hash || '#/dashboard').replace('#/', '') || 'dashboard';
  appEl.innerHTML = buildShell(initialRoute);

  // Fetch rates
  refreshRates().catch(() => {});

  // Load the initial page
  await switchPage(initialRoute);

  // Setup event delegation for navigation
  appEl.addEventListener('click', (e) => {
    // Sidebar navigation
    const navLink = e.target.closest('[data-route]');
    if (navLink) {
      e.preventDefault();
      const route = navLink.dataset.route;
      switchPage(route);
      // Close mobile sidebar
      document.querySelector('.sidebar')?.classList.remove('is-open');
      document.querySelector('.sidebar-scrim')?.classList.remove('is-open');
      // Update hash (for bookmarking)
      window.location.hash = `#/${route}`;
      return;
    }

    // Mobile menu toggle
    const menuBtn = e.target.closest('[data-menu-toggle]');
    if (menuBtn) {
      document.querySelector('.sidebar')?.classList.toggle('is-open');
      document.querySelector('.sidebar-scrim')?.classList.toggle('is-open');
      return;
    }

    // Sidebar scrim close
    if (e.target.closest('.sidebar-scrim')) {
      document.querySelector('.sidebar')?.classList.remove('is-open');
      document.querySelector('.sidebar-scrim')?.classList.remove('is-open');
      return;
    }

    // Theme toggle
    const themeBtn = e.target.closest('[data-theme-toggle]');
    if (themeBtn) {
      const currentTheme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', currentTheme);
      update(s => { s.settings.theme = currentTheme; }, { type: 'theme' });
      return;
    }

    // Currency selector
    const currSelect = e.target.closest('#currency-select-topbar');
    if (currSelect) {
      update(s => { s.settings.currency = currSelect.value; }, { type: 'settings-currency' });
      return;
    }
  });

  // Listen for hash changes to support browser back/forward
  window.addEventListener('hashchange', () => {
    const route = (window.location.hash || '#/dashboard').replace('#/', '') || 'dashboard';
    switchPage(route);
  });
}

function buildShell(activeRoute) {
  const lang = getCurrentLang();
  const currency = state.settings?.currency || 'VND';
  const user = state.user || { name: 'User' };

  const NAV_ITEMS = [
    { id: 'dashboard', icon: '📊', label: t('nav.dashboard') },
    { id: 'list', icon: '📋', label: t('nav.list') },
    { id: 'products', icon: '📦', label: t('nav.products') },
    { id: 'compare', icon: '⚖️', label: t('nav.compare') },
    { id: 'budget', icon: '💰', label: t('nav.budget') },
    { id: 'analytics', icon: '📈', label: t('nav.analytics') },
    { id: 'history', icon: '📜', label: t('nav.history') },
    { id: 'assistant', icon: '🤖', label: t('nav.assistant') },
  ];

  return `
    <div class="shell">
      <aside class="sidebar" role="navigation" aria-label="Main navigation">
        <div class="brand">
          <div class="brand__mark">
            <svg viewBox="0 0 40 40" fill="none" aria-hidden="true">
              <rect width="40" height="40" rx="12" fill="url(#brand-grad)"/>
              <defs><linearGradient id="brand-grad" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#5b7cff"/><stop offset="1" stop-color="#7b4dff"/></linearGradient></defs>
              <path d="M12 15.5h16l-1.3 12.2a2 2 0 0 1-2 1.8H15.3a2 2 0 0 1-2-1.8L12 15.5Z" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>
              <path d="M16.2 15.5v-1.9a3.8 3.8 0 0 1 7.6 0v1.9" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
              <path d="M25.4 22.1l.9 2 2 .9-2 .9-.9 2-.9-2-2-.9 2-.9.9-2Z" fill="#fff"/>
            </svg>
          </div>
          <div class="brand__text">
            <span class="brand__name">Smart Shopping</span>
            <span class="brand__sub">${t('app.sub')}</span>
          </div>
        </div>

        <div class="sidebar__scroll">
          <nav class="nav-group" aria-label="Main pages">
            ${NAV_ITEMS.map(item => `
              <a class="nav-link ${activeRoute === item.id ? 'is-active' : ''}" href="#/${item.id}" data-route="${item.id}">
                <span>${item.icon}</span>
                <span>${item.label}</span>
              </a>
            `).join('')}
          </nav>
        </div>

        <div class="sidebar__footer">
          <div class="sidebar-profile" data-route="settings">
            <div class="avatar">${UI.initials(user.name)}</div>
            <div class="sidebar-profile__text">
              <span class="sidebar-profile__name">${UI.esc(user.name)}</span>
              <span class="sidebar-profile__role">${UI.esc(user.plan || 'Free')}</span>
            </div>
            <span class="sidebar-profile__more">⚙️</span>
          </div>
        </div>
      </aside>

      <div class="sidebar-scrim"></div>

      <div class="main">
        <header class="topbar">
          <div class="topbar__left">
            <button class="icon-btn topbar__menu" data-menu-toggle aria-label="Menu">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="20" y1="6" y2="6"/><line x1="4" x2="20" y1="12" y2="12"/><line x1="4" x2="20" y1="18" y2="18"/></svg>
            </button>
            <nav class="crumbs" aria-label="Breadcrumb">
              <span class="crumbs__root">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="width:14px;height:14px"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
                <span>Smart Shopping</span>
              </span>
              <span class="crumbs__sep" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="width:11px;height:11px"><path d="m9 18 6-6-6-6"/></svg>
              </span>
              <span class="crumbs__current" id="breadcrumb-current">${t('nav.' + activeRoute)}</span>
            </nav>
          </div>

          <div class="topbar__right">
            <div class="currency-control">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"/></svg>
              <select id="currency-select-topbar" aria-label="Currency selector">
                ${Money.CURRENCIES.map(c => `<option value="${c.code}" ${currency === c.code ? 'selected' : ''}>${c.code}</option>`).join('')}
              </select>
            </div>
            <button class="icon-btn" data-theme-toggle aria-label="Toggle theme">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
            </button>
          </div>
        </header>

        <main class="content" id="page-content" tabindex="-1">
          <div class="boot" style="min-height:60vh">
            <div class="boot__mark"></div>
            <div class="boot__text">${t('common.loading')}</div>
          </div>
        </main>
      </div>
    </div>

    <div id="modal-root"></div>
    <div id="toast-root" class="toast-root"></div>
  `;
}

document.addEventListener('DOMContentLoaded', main);