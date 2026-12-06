/* ============================================================
   Product Manager page
   ============================================================ */
import { t, getCurrentLang } from '../i18n.js';
import { state, update, nextId } from '../store.js';
import * as Money from '../money.js';
import * as UI from '../ui.js';

let searchQuery = '';
let filterCat = 'all';
let showFavorites = false;

const CATEGORIES = ['Audio', 'Computers', 'Wearables', 'Fashion', 'Home', 'Accessories', 'Kitchen', 'Furniture', 'Other'];

const PRODUCT_IMAGES = [
  'assets/img/products/placeholder.svg',
  'assets/img/products/headphones.svg',
  'assets/img/products/laptop.svg',
  'assets/img/products/watch.svg',
  'assets/img/products/sneakers.svg',
  'assets/img/products/speaker.svg',
  'assets/img/products/backpack.svg',
  'assets/img/products/coffee.svg',
  'assets/img/products/lamp.svg',
  'assets/img/products/blender.svg',
  'assets/img/products/chair.svg',
  'assets/img/products/bottle.svg',
  'assets/img/products/sunglasses.svg',
  'assets/img/products/airfryer.svg',
  'assets/img/products/serum.svg',
];

function getRandomImage() {
  return PRODUCT_IMAGES[Math.floor(Math.random() * PRODUCT_IMAGES.length)];
}

export async function render(container) {
  const lang = getCurrentLang();
  const locale = Money.LOCALES[lang] || 'en-US';
  const currency = state.settings.currency || 'VND';
  const rates = state.rates?.rates || Money.FALLBACK_RATES;
  const listProducts = state.products || [];

  function fmt(amount) {
    return Money.formatMoney(amount, currency, locale);
  }

  function renderGrid() {
    let filtered = listProducts;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q));
    }
    if (filterCat !== 'all') {
      filtered = filtered.filter(p => p.category === filterCat);
    }
    if (showFavorites) {
      filtered = filtered.filter(p => p.favorite);
    }

    const grid = document.getElementById('product-grid');
    if (!grid) return;
    grid.innerHTML = filtered.length === 0 ? `
      <div class="empty" style="grid-column:1/-1">
        <div class="empty__art">📦</div>
        <div class="empty__title">${t('products.empty_title')}</div>
        <div class="empty__text">${t('products.empty_text')}</div>
      </div>
    ` : filtered.map((p, i) => `
      <div class="product-card" style="--i:${i % 8}">
        <div class="card-media">
          <button class="card-media-btn" data-view-product="${p.id}">
            <img src="${UI.esc(p.image || PRODUCT_IMAGES[0])}" alt="${UI.esc(p.name)}" loading="lazy" onerror="this.src='${PRODUCT_IMAGES[0]}'">
          </button>
          <span class="card-category">${UI.esc(t('categories.'+p.category) || p.category || 'Other')}</span>
          <button class="fav-btn ${p.favorite ? 'is-active' : ''}" data-fav-product="${p.id}" title="${t('products.favorite')}">
            ${p.favorite ? '❤️' : '🤍'}
          </button>
        </div>
        <div class="card-body">
          <h3 class="card-title"><button data-view-product="${p.id}">${UI.esc(p.name)}</button></h3>
          <p class="card-desc ${!p.description ? 'is-empty' : ''}">${UI.esc(p.description || t('products.description'))}</p>
          <div class="price-row">
            <span class="card-price">${fmt(p.priceVnd ? Money.displayValue({ amount: p.priceVnd, currency: 'VND', rate: Money.rateFor('VND', rates) }, currency, rates) : 0)}</span>
            ${p.currency ? `<span class="currency-tag">${UI.esc(p.currency)}</span>` : ''}
          </div>
          <div class="card-meta">
            <span>${p.stock > 0 ? '✅ ' + t('products.in_stock') : '❌ ' + t('products.out_of_stock')}</span>
          </div>
          <div class="card-actions">
            <button class="card-detail-btn" data-view-product="${p.id}">👁️ ${t('products.details')}</button>
            <button class="icon-btn compare ${p.inCompare ? 'is-active' : ''}" data-compare-product="${p.id}" title="${t('products.compare')}">⚖️</button>
            <button class="icon-btn" data-add-to-list="${p.id}" title="${t('products.added_to_list')}">🛒</button>
          </div>
        </div>
      </div>
    `).join('');

    const countEl = document.getElementById('product-count');
    if (countEl) countEl.textContent = `${filtered.length} sản phẩm`;
  }

  container.innerHTML = `
    <div class="page">
      <div class="page-head">
        <div class="page-head__main">
          <div class="page-head__eyebrow">📦 ${t('nav.products')}</div>
          <h1>${t('products.title')}</h1>
          <p class="page-head__sub">${t('products.subtitle')}</p>
        </div>
        <div class="page-head__actions">
          <button class="btn btn--primary" id="add-product-btn">+ ${t('products.add_product')}</button>
        </div>
      </div>

      <div class="filter-bar">
        <div style="position:relative;display:flex;align-items:center;flex:1;min-width:0">
          <span style="position:absolute;left:11px;color:var(--text-muted)">🔍</span>
          <input class="input" id="product-search" type="text" placeholder="${t('products.search')}" value="${UI.esc(searchQuery)}" style="padding-left:34px">
        </div>
        <select class="select" id="product-category-filter" style="width:auto">
          <option value="all">${t('products.all_categories')}</option>
          ${CATEGORIES.map(c => `<option value="${c}" ${filterCat === c ? 'selected' : ''}>${t('categories.'+c) || c}</option>`).join('')}
        </select>
        <label class="switch" style="display:flex;align-items:center;gap:6px;white-space:nowrap;">
          <input type="checkbox" id="fav-filter" ${showFavorites ? 'checked' : ''}>
          <span class="switch-track" style="display:inline-block;width:34px;height:20px;border-radius:999px;background:var(--bg-muted);position:relative;cursor:pointer">
            <span style="content:'';position:absolute;top:3px;left:3px;width:14px;height:14px;border-radius:50%;background:#fff;transition:transform .18s ease;transform:${showFavorites ? 'translateX(14px)' : 'none'}"></span>
          </span>
          ❤️ ${t('products.favorites')}
        </label>
        <span id="product-count" class="filter-bar__count"></span>
      </div>

      <div class="product-grid" id="product-grid" style="margin-top:16px"></div>
    </div>
  `;

  // Ensure we have at least some products
  if (listProducts.length === 0) {
    for (let i = 0; i < 3; i++) {
      update(s => {
        s.products.push({
          id: nextId('p'), name: `Sample Product ${i+1}`,
          category: CATEGORIES[i % CATEGORIES.length],
          price: Math.floor(Math.random() * 9000000 + 100000),
          priceVnd: Math.floor(Math.random() * 9000000 + 100000),
          currency: 'VND',
          image: getRandomImage(),
          description: 'This is a sample product description.',
          stock: Math.floor(Math.random() * 20),
          favorite: false,
          createdAt: new Date().toISOString(),
        });
      }, { type: 'products-add' });
    }
  }

  renderGrid();

  document.getElementById('add-product-btn').addEventListener('click', () => showProductModal());
  document.getElementById('product-search').addEventListener('input', e => {
    searchQuery = e.target.value;
    renderGrid();
  });
  document.getElementById('product-category-filter').addEventListener('change', e => {
    filterCat = e.target.value;
    renderGrid();
  });
  document.getElementById('fav-filter').addEventListener('change', e => {
    showFavorites = e.target.checked;
    renderGrid();
  });

  container.addEventListener('click', e => {
    const viewBtn = e.target.closest('[data-view-product]');
    if (viewBtn) {
      const id = viewBtn.dataset.viewProduct;
      showProductDetail(id);
      return;
    }

    const favBtn = e.target.closest('[data-fav-product]');
    if (favBtn) {
      const id = favBtn.dataset.favProduct;
      update(s => {
        const p = s.products.find(pr => pr.id === id);
        if (p) p.favorite = !p.favorite;
      }, { type: 'product-fav' });
      renderGrid();
      return;
    }

    const addBtn = e.target.closest('[data-add-to-list]');
    if (addBtn) {
      const id = addBtn.dataset.addToList;
      const product = listProducts.find(p => p.id === id);
      if (product) {
        update(s => {
          if (!s.lists?.[0]) {
            s.lists = s.lists || [];
            s.lists.push({
              id: nextId('l'), name: 'My Shopping List',
              budget: { amount: 0, currency: 'VND', rate: 1 },
              createdAt: new Date().toISOString(), items: []
            });
          }
          const list = s.lists[0];
          if (!list.items.find(i => i.name === product.name)) {
            list.items.push({
              id: nextId('i'), name: product.name, qty: 1,
              price: { amount: product.price, currency: product.currency || 'VND', rate: Money.rateFor(product.currency || 'VND', rates) },
              category: product.category, done: false, priority: 'normal', note: '',
            });
          }
        }, { type: 'list-add' });
        UI.toast(t('products.added_to_list'));
      }
      return;
    }
  });

  function showProductModal(existing) {
    const isEdit = !!existing;
    const title = isEdit ? t('products.edit_product') : t('products.add_product');

    const body = `
      <div class="form-grid">
        <div class="field field--full">
          <label class="field__label">${t('products.name')}</label>
          <input class="input" id="prod-name" value="${UI.esc(existing?.name || '')}">
        </div>
        <div class="field">
          <label class="field__label">${t('products.price')}</label>
          <input class="input" id="prod-price" type="number" min="0" value="${existing?.price || ''}">
        </div>
        <div class="field">
          <label class="field__label">${t('products.category')}</label>
          <select class="select" id="prod-category">
            ${CATEGORIES.map(c => `<option value="${c}" ${existing?.category === c ? 'selected' : ''}>${t('categories.'+c) || c}</option>`).join('')}
          </select>
        </div>
        <div class="field field--full">
          <label class="field__label">${t('products.description')}</label>
          <textarea class="textarea" id="prod-desc" rows="3">${UI.esc(existing?.description || '')}</textarea>
        </div>
        <div class="field field--full">
          <label class="field__label">${t('products.image')}</label>
          <input class="input" id="prod-image" value="${UI.esc(existing?.image || '')}" placeholder="URL or path">
        </div>
      </div>
    `;

    UI.openModal({
      title,
      size: 'md',
      body,
      footer: `
        <button class="btn btn--secondary" data-modal-close>${t('common.cancel')}</button>
        <button class="btn btn--primary" id="save-product-btn">${t('common.save')}</button>
      `,
      onMount: (dialog, close) => {
        document.getElementById('save-product-btn').addEventListener('click', () => {
          const name = document.getElementById('prod-name').value.trim();
          const price = parseFloat(document.getElementById('prod-price').value) || 0;
          const category = document.getElementById('prod-category').value;
          const description = document.getElementById('prod-desc').value.trim();
          const image = document.getElementById('prod-image').value.trim() || getRandomImage();
          if (!name) { UI.toast(t('common.error'), 'error'); return; }

          if (isEdit && existing) {
            update(s => {
              const p = s.products.find(pr => pr.id === existing.id);
              if (p) {
                p.name = name; p.price = price; p.category = category;
                p.description = description; p.image = image;
                p.priceVnd = price;
              }
            }, { type: 'product-update' });
          } else {
            update(s => {
              s.products.push({
                id: nextId('p'), name, price, priceVnd: price,
                currency: 'VND', category, description, image,
                stock: Math.floor(Math.random() * 20) + 1,
                favorite: false, createdAt: new Date().toISOString(),
              });
            }, { type: 'product-add' });
          }
          close();
          renderGrid();
          UI.toast(t('common.success'));
        });
        requestAnimationFrame(() => document.getElementById('prod-name').focus());
      },
    });
  }

  function showProductDetail(id) {
    const product = listProducts.find(p => p.id === id);
    if (!product) return;

    UI.openModal({
      title: t('products.details'),
      size: 'lg',
      body: `
        <div style="display:grid;grid-template-columns:300px 1fr;gap:24px;align-items:start">
          <div style="border-radius:12px;overflow:hidden;background:var(--bg-muted)">
            <img src="${UI.esc(product.image || PRODUCT_IMAGES[0])}" alt="${UI.esc(product.name)}" style="width:100%;aspect-ratio:4/3;object-fit:cover" onerror="this.src='${PRODUCT_IMAGES[0]}'">
          </div>
          <div>
            <span class="badge badge--info">${UI.esc(t('categories.'+product.category) || product.category)}</span>
            <h2 style="margin:10px 0 6px;font-size:24px;font-weight:700">${UI.esc(product.name)}</h2>
            <div style="font-size:28px;font-weight:700;color:var(--primary);margin:12px 0">${fmt(product.priceVnd ? Money.displayValue({ amount: product.priceVnd, currency: 'VND', rate: Money.rateFor('VND', rates) }, currency, rates) : 0)}</div>
            <p style="color:var(--text-secondary);line-height:1.6;margin:8px 0">${UI.esc(product.description || 'No description available.')}</p>
            <div style="display:flex;gap:8px;margin-top:16px">
              <button class="btn btn--primary" id="detail-buy-btn">🛒 ${t('products.added_to_list')}</button>
              <button class="btn btn--secondary" id="detail-fav-btn">${product.favorite ? '❤️' : '🤍'} ${t('products.favorite')}</button>
            </div>
          </div>
        </div>
      `,
      onMount: (dialog, close) => {
        document.getElementById('detail-buy-btn').addEventListener('click', () => {
          update(s => {
            if (!s.lists?.[0]) {
              s.lists = s.lists || [];
              s.lists.push({ id: nextId('l'), name: 'My Shopping List', budget: { amount: 0, currency: 'VND', rate: 1 }, createdAt: new Date().toISOString(), items: [] });
            }
            const list = s.lists[0];
            if (!list.items.find(i => i.name === product.name)) {
              list.items.push({
                id: nextId('i'), name: product.name, qty: 1,
                price: { amount: product.price, currency: product.currency || 'VND', rate: Money.rateFor(product.currency || 'VND', rates) },
                category: product.category, done: false, priority: 'normal', note: '',
              });
            }
          }, { type: 'list-add' });
          UI.toast(t('products.added_to_list'));
        });
        document.getElementById('detail-fav-btn').addEventListener('click', () => {
          update(s => {
            const p = s.products.find(pr => pr.id === product.id);
            if (p) p.favorite = !p.favorite;
          }, { type: 'product-fav' });
          close();
          renderGrid();
          UI.toast(t('common.success'));
        });
      },
    });
  }

  return () => {};
}