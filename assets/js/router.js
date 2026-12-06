/* ============================================================
   ROUTER — hash-based SPA routing with lazy page loading
   ============================================================ */

const ROUTES = {
  dashboard: { path: '#/dashboard', label: 'dashboard', icon: 'dashboard' },
  list: { path: '#/list', label: 'list', icon: 'list' },
  products: { path: '#/products', label: 'products', icon: 'package' },
  compare: { path: '#/compare', label: 'compare', icon: 'compare' },
  budget: { path: '#/budget', label: 'budget', icon: 'wallet' },
  analytics: { path: '#/analytics', label: 'analytics', icon: 'chart' },
  history: { path: '#/history', label: 'history', icon: 'history' },
  assistant: { path: '#/assistant', label: 'assistant', icon: 'sparkles' },
  settings: { path: '#/settings', label: 'settings', icon: 'settings' },
};

let currentRoute = null;
let currentCleanup = null;
let isNavigating = false;
let routeChangeListeners = [];

export function getRoutes() {
  return ROUTES;
}

export function getCurrentRoute() {
  return currentRoute;
}

export function onRouteChange(fn) {
  routeChangeListeners.push(fn);
  return () => {
    routeChangeListeners = routeChangeListeners.filter(f => f !== fn);
  };
}

export function navigate(path) {
  const hash = path.startsWith('#') ? path : `#/${path.replace(/^\/+/, '')}`;
  if (window.location.hash === hash) {
    handleRoute();
  } else {
    window.location.hash = hash;
  }
}

export function initRouter() {
  window.addEventListener('hashchange', handleRoute);
  if (!window.location.hash || window.location.hash === '#') {
    window.location.hash = '#/dashboard';
  } else {
    handleRoute();
  }
}

async function handleRoute() {
  if (isNavigating) return;
  isNavigating = true;

  try {
    const hash = window.location.hash || '#/dashboard';
    const matched = Object.values(ROUTES).find(r => r.path === hash);

    if (!matched) {
      window.location.hash = '#/dashboard';
      return;
    }

    // Same page — no-op (unless cleanup needs to run)
    if (currentRoute === matched.label && currentCleanup) {
      return;
    }

    const container = document.getElementById('page-content');
    if (!container) return;

    // Run previous page cleanup
    if (currentCleanup && typeof currentCleanup === 'function') {
      try { currentCleanup(); } catch (e) { console.error('[router] cleanup error:', e); }
    }
    currentCleanup = null;

    // Set loading indicator
    container.innerHTML = `<div class="boot" style="min-height:60vh"><div class="boot__mark"></div><div class="boot__text">Loading ${matched.label}…</div></div>`;

    // Load and render the new page
    const pageModule = await loadPage(matched.label);
    if (!pageModule || !pageModule.render) {
      throw new Error(`Page "${matched.label}" has no render export`);
    }

    currentRoute = matched.label;
    currentCleanup = await pageModule.render(container);

    // Notify route change listeners
    for (const fn of routeChangeListeners) {
      try { fn(matched.label); } catch (e) { console.error('[router] listener error:', e); }
    }

    // Update nav active state
    document.querySelectorAll('.nav-link').forEach(el => {
      el.classList.toggle('is-active', el.dataset.route === matched.label);
    });

    // Update breadcrumb
    const bc = document.getElementById('breadcrumb-current');
    if (bc) bc.textContent = matched.label.charAt(0).toUpperCase() + matched.label.slice(1);

    // Scroll to top
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (err) {
    console.error('[router] page load error:', err);
    const container = document.getElementById('page-content');
    if (container && currentRoute) {
      container.innerHTML = `<div class="empty" style="min-height:60vh"><div class="empty__art">⚠️</div><div class="empty__title">Failed to load page</div><div class="empty__text">${err.message || 'Unknown error'}</div></div>`;
    }
  } finally {
    isNavigating = false;
  }
}

async function loadPage(name) {
  const pages = {
    dashboard: () => import('./pages/dashboard.js'),
    list: () => import('./pages/list.js'),
    products: () => import('./pages/products.js'),
    compare: () => import('./pages/compare.js'),
    budget: () => import('./pages/budget.js'),
    analytics: () => import('./pages/analytics.js'),
    history: () => import('./pages/history.js'),
    assistant: () => import('./pages/assistant.js'),
    settings: () => import('./pages/settings.js'),
  };

  const loader = pages[name];
  if (!loader) throw new Error(`Unknown page: ${name}`);

  const mod = await loader();
  return mod;
}