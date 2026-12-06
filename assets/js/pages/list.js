/* ============================================================
   Shopping List page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update, emit, nextId } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

let searchTerm = '';
let filterCategory = 'all';
let filterPriority = 'all';

const PRIORITIES = ['high', 'normal', 'low'];
const LIST_CATEGORIES = ['Groceries', 'Household', 'Health', 'Electronics', 'Fashion', 'Home', 'Other'];

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;

  function fmt(amount) {
    return Money.formatMoney(amount, currency, locale);
  }

  function renderList() {
    const lists = state.lists || [];
    const allItems = lists.flatMap(l => l.items.map(i => ({ ...i, listId: l.id, listName: l.name })));

    let filtered = allItems;
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      filtered = filtered.filter(i => i.name.toLowerCase().includes(q) || i.note?.toLowerCase().includes(q));
    }
    if (filterCategory !== 'all') {
      filtered = filtered.filter(i => i.category === filterCategory);
    }
    if (filterPriority !== 'all') {
      filtered = filtered.filter(i => i.priority === filterPriority);
    }

    const checked = filtered.filter(i => i.done);
    const unchecked = filtered.filter(i => !i.done);
    const estTotal = filtered.reduce((sum, i) => sum + (Money.displayValue(i.price, currency, rates) * (i.qty || 1)), 0);
    const actTotal = checked.reduce((sum, i) => sum + (Money.displayValue(i.price, currency, rates) * (i.qty || 1)), 0);

    const listEl = document.getElementById('list-items');
    if (!listEl) return;
    listEl.innerHTML = filtered.length === 0 ? `
      <div class="empty">
        <div class="empty__art">📋</div>
        <div class="empty__title">${t('list.empty_title')}</div>
        <div class="empty__text">${t('list.empty_text')}</div>
      </div>
    ` : [...unchecked, ...checked].map(item => `
      <div class="txn-row ${item.done ? '' : ''}" data-item-id="${item.id}" style="cursor:default">
        <div class="txn-main" style="flex:1">
          <div class="txn-store" style="font-weight:${item.done ? '500' : '650'}">
            <span style="${item.done ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${UI.esc(item.name)}</span>
            ${item.done ? `<span class="badge badge--success" style="margin-left:8px">✓ ${t('list.checked')}</span>` : `<span class="badge badge--info" style="margin-left:8px">○ ${t('list.unchecked')}</span>`}
          </div>
          <div class="txn-meta">
            ${item.category ? `<span class="chip chip--${item.category.toLowerCase()}">${UI.esc(t('categories.'+item.category) || item.category)}</span>` : ''}
            ${item.priority ? `<span class="chip">${t('list.'+item.priority)}</span>` : ''}
            ${item.note ? `<span>📝 ${UI.esc(item.note)}</span>` : ''}
          </div>
        </div>
        <div class="txn-amount">
          <div class="txn-total">${fmt(Money.displayValue(item.price, currency, rates))}</div>
          <div class="txn-budget">× ${item.qty || 1}</div>
        </div>
        <div class="txn-actions">
          <button class="icon-btn" data-toggle-item="${item.id}" title="${t('list.mark_done')}">${item.done ? '↩' : '✓'}</button>
          <button class="icon-btn" data-edit-item="${item.id}" title="${t('common.edit')}">✏️</button>
          <button class="icon-btn danger" data-delete-item="${item.id}" title="${t('common.delete')}">🗑️</button>
        </div>
      </div>
    `).join('');

    const estEl = document.getElementById('list-est-total');
    const actEl = document.getElementById('list-act-total');
    const countEl = document.getElementById('list-count');
    if (estEl) estEl.textContent = fmt(estTotal);
    if (actEl) actEl.textContent = fmt(actTotal);
    if (countEl) countEl.textContent = t('list.items_count', { count: filtered.length });
  }

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">📋 ${t('nav.list')}</div>
          <h1>${t('list.title')}</h1>
          <p class="page-head__sub">${t('list.subtitle')}</p>
        </div>
        <div class="page-head__actions">
          <button class="btn btn--primary" id="add-item-btn">+ ${t('list.add_item')}</button>
        </div>
      </div>

      <div class="filter-bar">
        <div class="input-group" style="position:relative;display:flex;align-items:center;flex:1;min-width:0">
          <span style="position:absolute;left:11px;color:var(--text-muted)">🔍</span>
          <input class="input" id="list-search" type="text" placeholder="${t('list.search')}" value="${UI.esc(searchTerm)}" style="padding-left:34px">
        </div>
        <select class="select" id="list-category-filter" style="width:auto">
          <option value="all">${t('list.all_categories')}</option>
          ${LIST_CATEGORIES.map(c => `<option value="${c}" ${filterCategory === c ? 'selected' : ''}>${t('categories.'+c) || c}</option>`).join('')}
        </select>
        <select class="select" id="list-priority-filter" style="width:auto">
          <option value="all">${t('list.all_priorities')}</option>
          ${PRIORITIES.map(p => `<option value="${p}" ${filterPriority === p ? 'selected' : ''}>${t('list.'+p)}</option>`).join('')}
        </select>
      </div>

      <div class="card" style="margin-top:16px">
        <div class="card__head">
          <div class="flex-between" style="width:100%">
            <div class="card__title">📋 ${t('list.title')}</div>
            <span id="list-count" class="history-card__count"></span>
          </div>
        </div>
        <div style="display:flex;gap:24px;padding:0 20px 16px">
          <div><span class="section-label">${t('list.estimated_total')}: </span><strong id="list-est-total" class="num"></strong></div>
          <div><span class="section-label">${t('list.actual_total')}: </span><strong id="list-act-total" class="num"></strong></div>
        </div>
        <div id="list-items" class="card__body" style="padding-top:0"></div>
      </div>
    </div>
  `;

  renderList();

  // Event handlers
  document.getElementById('add-item-btn').addEventListener('click', () => showItemModal());
  document.getElementById('list-search').addEventListener('input', (e) => {
    searchTerm = e.target.value;
    renderList();
  });
  document.getElementById('list-category-filter').addEventListener('change', (e) => {
    filterCategory = e.target.value;
    renderList();
  });
  document.getElementById('list-priority-filter').addEventListener('change', (e) => {
    filterPriority = e.target.value;
    renderList();
  });

  container.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('[data-toggle-item]');
    if (toggleBtn) {
      const id = toggleBtn.dataset.toggleItem;
      update(s => {
        for (const list of s.lists) {
          const item = list.items.find(i => i.id === id);
          if (item) { item.done = !item.done; break; }
        }
      }, { type: 'list-toggle' });
      renderList();
      return;
    }

    const editBtn = e.target.closest('[data-edit-item]');
    if (editBtn) {
      const id = editBtn.dataset.editItem;
      for (const list of state.lists) {
        const item = list.items.find(i => i.id === id);
        if (item) { showItemModal(item, list.id); break; }
      }
      return;
    }

    const deleteBtn = e.target.closest('[data-delete-item]');
    if (deleteBtn) {
      const id = deleteBtn.dataset.deleteItem;
      UI.confirmDialog({ title: t('list.confirm_delete'), message: '' }).then(confirmed => {
        if (confirmed) {
          update(s => {
            for (const list of s.lists) {
              const idx = list.items.findIndex(i => i.id === id);
              if (idx >= 0) { list.items.splice(idx, 1); break; }
            }
          }, { type: 'list-delete' });
          renderList();
          UI.toast(t('common.success'));
        }
      });
      return;
    }
  });

  function showItemModal(existing, listId) {
    const isEdit = !!existing;
    const title = isEdit ? t('list.edit_item') : t('list.add_item');
    const list = state.lists?.find(l => l.id === listId) || state.lists?.[0];
    const currentListId = list?.id || '';

    const body = `
      <div class="form-grid">
        <div class="field field--full">
          <label class="field__label">${t('list.name')}</label>
          <input class="input" id="item-name" value="${UI.esc(existing?.name || '')}" placeholder="${t('list.name')}">
        </div>
        <div class="field">
          <label class="field__label">${t('list.quantity')}</label>
          <input class="input" id="item-qty" type="number" min="0.5" step="0.5" value="${existing?.qty || 1}">
        </div>
        <div class="field">
          <label class="field__label">${t('list.price')}</label>
          <input class="input" id="item-price" type="number" min="0" step="1000" value="${existing?.price?.amount || ''}">
        </div>
        <div class="field">
          <label class="field__label">${t('list.category')}</label>
          <select class="select" id="item-category">
            ${LIST_CATEGORIES.map(c => `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${t('categories.'+c) || c}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="field__label">${t('list.priority')}</label>
          <select class="select" id="item-priority">
            ${PRIORITIES.map(p => `<option value="${p}" ${existing?.priority === p ? 'selected' : ''}>${t('list.'+p)}</option>`).join('')}
          </select>
        </div>
        <div class="field field--full">
          <label class="field__label">${t('list.note')}</label>
          <input class="input" id="item-note" value="${UI.esc(existing?.note || '')}" placeholder="${t('list.note')}">
        </div>
      </div>
    `;

    UI.openModal({
      title,
      size: 'md',
      body,
      footer: `
        <button class="btn btn--secondary" data-modal-close>${t('common.cancel')}</button>
        <button class="btn btn--primary" id="save-item-btn">${t('common.save')}</button>
      `,
      onMount: (dialog, close) => {
        document.getElementById('save-item-btn').addEventListener('click', () => {
          const name = document.getElementById('item-name').value.trim();
          const qty = parseFloat(document.getElementById('item-qty').value) || 1;
          const price = parseFloat(document.getElementById('item-price').value) || 0;
          const category = document.getElementById('item-category').value;
          const priority = document.getElementById('item-priority').value;
          const note = document.getElementById('item-note').value.trim();
          if (!name) { UI.toast(t('common.error'), 'error'); return; }

          if (isEdit && existing) {
            update(s => {
              for (const list of s.lists) {
                const item = list.items.find(i => i.id === existing.id);
                if (item) {
                  item.name = name; item.qty = qty; item.category = category;
                  item.priority = priority; item.note = note;
                  item.price = { amount: price, currency: currency, rate: Money.rateFor(currency, rates) };
                  break;
                }
              }
            }, { type: 'list-update' });
          } else {
            const targetListId = listId || currentListId || state.lists?.[0]?.id;
            update(s => {
              const target = s.lists.find(l => l.id === targetListId);
              if (target) {
                target.items.push({
                  id: nextId('i'),
                  name, qty, category, priority, note, done: false,
                  price: { amount: price, currency: currency, rate: Money.rateFor(currency, rates) },
                });
              }
            }, { type: 'list-add' });
          }
          close();
          renderList();
          UI.toast(t('common.success'));
        });
        requestAnimationFrame(() => document.getElementById('item-name').focus());
      },
    });
  }

  return () => { /* cleanup */ };
}