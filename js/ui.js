/* SmartSpend – shared UI helpers: shell, icons, modals, toasts. */
(function () {
  'use strict';

  const ICONS = {
    dashboard: '<rect x="3" y="3" width="7" height="7" rx="1.6"/><rect x="14" y="3" width="7" height="7" rx="1.6"/><rect x="3" y="14" width="7" height="7" rx="1.6"/><rect x="14" y="14" width="7" height="7" rx="1.6"/>',
    bag: '<path d="M6 7h12l1 13H5L6 7Z"/><path d="M9 7a3 3 0 0 1 6 0"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/>',
    wallet: '<path d="M20 7V5.5A2.5 2.5 0 0 0 17.5 3H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h12a2 2 0 0 0 2-2v-2"/><path d="M21 8h-5a3 3 0 0 0 0 6h5a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1Z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    exchange: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    chevronRight: '<path d="m9 6 6 6-6 6"/>',
    alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4M12 17h.01"/>',
    check: '<path d="m5 12 5 5L20 7"/>',
    checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    arrowUpRight: '<path d="M7 17 17 7M7 7h10v10"/>',
    arrowDown: '<path d="M12 5v14M6 13l6 6 6-6"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    sparkles: '<path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z"/><path d="M19 17l.7 2.3L22 20l-2.3.7L19 23l-.7-2.3L16 20l2.3-.7L19 17Z"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    trendUp: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
    pie: '<path d="M21 12a9 9 0 1 1-9-9v9h9Z"/>',
    receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2V3Z"/><path d="M9 8h6M9 12h6"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8L3 5Z"/>',
    arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    arrowUp: '<path d="M12 19V5M6 11l6-6 6 6"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
    refresh: '<path d="M20 11a8 8 0 0 0-14.8-3L3 11"/><path d="M3 5v6h6"/><path d="M4 13a8 8 0 0 0 14.8 3L21 13"/><path d="M21 19v-6h-6"/>',
    shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
    creditCard: '<rect x="2" y="5" width="20" height="14" rx="2.5"/><path d="M2 10h20"/>'
  };

  const NAV_SECTIONS = [
    {
      label: 'Tổng quan',
      items: [{ id: 'dashboard', label: 'Tổng quan', href: 'index.html', icon: 'dashboard' }]
    },
    {
      label: 'Mua sắm',
      items: [
        { id: 'shopping-list', label: 'Danh sách mua sắm', href: 'shopping-list.html', icon: 'bag' },
        { id: 'history', label: 'Lịch sử mua sắm', href: 'history.html', icon: 'history' }
      ]
    },
    {
      label: 'Tài chính',
      items: [
        { id: 'budget', label: 'Ngân sách', href: 'budget.html', icon: 'wallet' },
        { id: 'analytics', label: 'Phân tích', href: 'analytics.html', icon: 'chart' }
      ]
    }
  ];

  let modalCount = 0;

  function icon(name, size) {
    const px = size || 18;
    return `<svg width="${px}" height="${px}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
  }

  function escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[character]));
  }

  function renderShell(active) {
    const sidebar = document.getElementById('sidebar');
    const topbar = document.getElementById('topbar');
    const activeItem = NAV_SECTIONS.flatMap((section) => section.items).find((item) => item.id === active) || NAV_SECTIONS[0].items[0];

    if (sidebar) {
      const nav = NAV_SECTIONS.map((section) => `
        <div class="nav-section">
          <span class="nav-label">${section.label}</span>
          ${section.items.map((item) => `
            <a class="nav-item ${item.id === active ? 'is-active' : ''}" href="${item.href}" ${item.id === active ? 'aria-current="page"' : ''}>
              ${icon(item.icon, 18)}
              <span>${item.label}</span>
            </a>
          `).join('')}
        </div>
      `).join('');

      const base = Store.getBaseCurrency();
      const usdRate = Store.getRate('USD');
      const updated = Store.getSettings().ratesUpdatedAt;

      sidebar.innerHTML = `
        <a class="brand" href="index.html" aria-label="SmartSpend – về trang tổng quan">
          <span class="brand-mark" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 7V5.5A2.5 2.5 0 0 0 16.5 3H6a3 3 0 0 0-3 3v12a3 3 0 0 0 3 3h12a2 2 0 0 0 2-2v-2"/>
              <path d="M21 8h-5a3 3 0 0 0 0 6h5a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1Z"/>
              <path d="M8 8h4"/>
            </svg>
          </span>
          <span class="brand-text"><strong>SmartSpend</strong><small>Quản lý chi tiêu</small></span>
        </a>
        <nav class="nav" aria-label="Điều hướng chính">${nav}</nav>
        <div class="sidebar-foot">
          <div class="rate-card">
            <div class="rate-card-head"><span>Tỷ giá chung</span>${icon('exchange', 14)}</div>
            <div class="rate-line">1 USD = <strong>${Store.formatMoney(usdRate, 'VND')}</strong></div>
            <small>Cập nhật ${Store.formatDate(updated)} · Hiển thị ${escapeHtml(base)}</small>
          </div>
          <div class="sidebar-note">${icon('shield', 14)} Dữ liệu lưu trên thiết bị</div>
        </div>
      `;
    }

    if (topbar) {
      topbar.innerHTML = `
        <div class="topbar-left">
          <button class="icon-btn menu-btn" id="menuToggle" type="button" aria-label="Mở menu" aria-expanded="false">${icon('menu', 20)}</button>
          <span class="topbar-crumb">SmartSpend</span>
          <span class="topbar-sep">/</span>
          <strong>${activeItem.label}</strong>
        </div>
        <div class="topbar-right">
          <span class="date-pill">${icon('calendar', 15)} ${Store.formatDate(Store.todayISO())}</span>
          <span class="avatar" title="Tài khoản của bạn" aria-hidden="true">VA</span>
        </div>
      `;
    }

    const scrim = document.getElementById('navScrim');
    const menuBtn = document.getElementById('menuToggle');

    function closeNav() {
      document.body.classList.remove('nav-open');
      if (menuBtn) menuBtn.setAttribute('aria-expanded', 'false');
    }

    if (menuBtn) {
      menuBtn.addEventListener('click', () => {
        const open = document.body.classList.toggle('nav-open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
    }
    if (scrim) scrim.addEventListener('click', closeNav);
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeNav();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 980) closeNav();
    });
    document.body.dataset.page = active;
  }

  function pageHead({ eyebrow, title, subtitle, actions }) {
    return `
      <header class="page-head">
        <div class="page-head-copy">
          ${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}
          <h1>${title}</h1>
          ${subtitle ? `<p>${subtitle}</p>` : ''}
        </div>
        ${actions ? `<div class="page-actions">${actions}</div>` : ''}
      </header>
    `;
  }

  function cardHead(title, subtitle, right) {
    return `
      <div class="card-head">
        <div>
          <h2>${title}</h2>
          ${subtitle ? `<p>${subtitle}</p>` : ''}
        </div>
        ${right ? `<div class="card-head-right">${right}</div>` : ''}
      </div>
    `;
  }

  function categoryIcon(category, extraClass) {
    const item = category || { icon: '📦', color: '#64748b', name: 'Khác' };
    return `<span class="cat-icon ${extraClass || ''}" style="--c:${item.color}" aria-hidden="true">${item.icon}</span>`;
  }

  function categoryChip(category) {
    const item = category || { color: '#64748b', name: 'Khác' };
    return `<span class="cat-chip"><span class="cat-dot" style="background:${item.color}"></span>${escapeHtml(item.name)}</span>`;
  }

  function toneClass(tone) {
    if (tone === 'danger') return 'danger';
    if (tone === 'warn') return 'warn';
    if (tone === 'muted') return 'muted';
    return 'ok';
  }

  function donut({ percent = 0, tone = 'ok', label = '', sublabel = '', size = 180, stroke = 16, className = '' }) {
    const safePercent = Math.max(0, Math.min(Number(percent) || 0, 100));
    const radius = 70;
    const circumference = 2 * Math.PI * radius;
    const offset = circumference * (1 - safePercent / 100);
    const color = tone === 'danger' ? '#e11d48' : tone === 'warn' ? '#d97706' : '#0d9488';
    return `
      <div class="donut ${className}" style="width:${size}px">
        <svg viewBox="0 0 180 180" role="img" aria-label="${escapeHtml(sublabel || label)}">
          <circle cx="90" cy="90" r="${radius}" fill="none" stroke="#edf1f7" stroke-width="${stroke}"/>
          <circle class="donut-progress" cx="90" cy="90" r="${radius}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${circumference}" stroke-dashoffset="${offset}"/>
        </svg>
        ${label ? `<div class="donut-center"><strong>${label}</strong>${sublabel ? `<span>${sublabel}</span>` : ''}</div>` : ''}
      </div>
    `;
  }

  function progressBar(percent, tone, extraClass) {
    const value = Math.max(0, Math.min(Number(percent) || 0, 100));
    return `<div class="bar ${extraClass || ''} ${tone && tone !== 'ok' ? tone : ''}"><span style="width:${value}%"></span></div>`;
  }

  function currencyOptions(selected, options) {
    const settings = options || {};
    const list = Store.getCurrencies();
    const first = settings.placeholder ? `<option value="">${escapeHtml(settings.placeholder)}</option>` : '';
    return first + list.map((currency) => `
      <option value="${currency.code}" ${currency.code === selected ? 'selected' : ''}>
        ${currency.code} · ${currency.name}
      </option>
    `).join('');
  }

  function emptyState({ icon: iconName = 'sparkles', title, text, action = '' }) {
    return `
      <div class="empty-state">
        <div class="empty-icon">${icon(iconName, 26)}</div>
        <h3>${title}</h3>
        <p>${text}</p>
        ${action ? `<div class="empty-action">${action}</div>` : ''}
      </div>
    `;
  }

  function toast(message, type = 'ok') {
    let stack = document.getElementById('toastStack');
    if (!stack) {
      stack = document.createElement('div');
      stack.id = 'toastStack';
      stack.className = 'toast-stack';
      stack.setAttribute('aria-live', 'polite');
      document.body.appendChild(stack);
    }
    const item = document.createElement('div');
    item.className = `toast toast-${type}`;
    const iconName = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'checkCircle';
    item.innerHTML = `${icon(iconName, 18)}<span></span>`;
    item.querySelector('span').textContent = message;
    stack.appendChild(item);
    window.setTimeout(() => {
      item.classList.add('is-leaving');
      window.setTimeout(() => item.remove(), 220);
    }, 3800);
  }

  function modal({ title, subtitle = '', body, footer = '', size = '', onMount, onClose, closeOnBackdrop = true }) {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    modalCount += 1;
    backdrop.style.zIndex = String(100 + modalCount * 2);
    const titleId = `modal-title-${modalCount}-${Date.now()}`;
    backdrop.innerHTML = `
      <div class="modal ${size === 'lg' ? 'modal-lg' : ''} ${size === 'sm' ? 'modal-sm' : ''}" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
        <div class="modal-head">
          <div>
            <h2 id="${titleId}">${title}</h2>
            ${subtitle ? `<p>${subtitle}</p>` : ''}
          </div>
          <button class="icon-btn modal-close" type="button" aria-label="Đóng">${icon('x', 18)}</button>
        </div>
        <div class="modal-body">${body}</div>
        ${footer ? `<div class="modal-foot">${footer}</div>` : ''}
      </div>
    `;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.body.appendChild(backdrop);

    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      backdrop.classList.add('is-closing');
      window.setTimeout(() => {
        backdrop.remove();
        modalCount = Math.max(0, modalCount - 1);
        if (!document.querySelector('.modal-backdrop')) document.body.style.overflow = previousOverflow;
        if (typeof onClose === 'function') onClose();
      }, 140);
      document.removeEventListener('keydown', onKeydown);
    }

    function onKeydown(event) {
      if (event.key === 'Escape') close();
    }

    backdrop.querySelector('.modal-close').addEventListener('click', close);
    if (closeOnBackdrop) {
      backdrop.addEventListener('mousedown', (event) => {
        if (event.target === backdrop) close();
      });
    }
    document.addEventListener('keydown', onKeydown);

    const focusTarget = backdrop.querySelector('input:not([type="hidden"]), select, textarea, button');
    if (focusTarget) window.setTimeout(() => focusTarget.focus(), 30);

    if (typeof onMount === 'function') onMount(backdrop, close);

    return { el: backdrop, close };
  }

  function confirmDialog({ title = 'Xác nhận', message, confirmLabel = 'Xác nhận', cancelLabel = 'Hủy', danger = false }) {
    return new Promise((resolve) => {
      let settled = false;
      modal({
        title,
        body: `<p class="confirm-text">${message}</p>`,
        footer: `
          <button type="button" class="btn btn-secondary" data-close>${escapeHtml(cancelLabel)}</button>
          <button type="button" class="btn ${danger ? 'btn-danger-solid' : 'btn-primary'}" id="confirmAction">${escapeHtml(confirmLabel)}</button>
        `,
        size: 'sm',
        onMount(el, close) {
          el.querySelector('#confirmAction').addEventListener('click', () => {
            settled = true;
            close();
            resolve(true);
          });
          el.querySelector('[data-close]').addEventListener('click', () => {
            settled = true;
            close();
            resolve(false);
          });
        },
        onClose() {
          if (!settled) resolve(false);
        }
      });
    });
  }

  window.UI = {
    icon,
    escapeHtml,
    renderShell,
    pageHead,
    cardHead,
    categoryIcon,
    categoryChip,
    toneClass,
    donut,
    progressBar,
    currencyOptions,
    emptyState,
    toast,
    modal,
    confirmDialog
  };
})();
