/* MarketMate — shared product data layer
 * Primary storage: IndexedDB. Fallback: localStorage (only when the browser
 * blocks IndexedDB, e.g. some file:// contexts).
 */
(function (global) {
  'use strict';

  const DB_NAME = 'marketmate-products';
  const DB_VERSION = 1;
  const MAX_COMPARE = 4;
  const LS_PREFIX = 'marketmate:';

  const CURRENCIES = {
    VND: { code: 'VND', symbol: '₫', label: 'VND — Việt Nam đồng', rate: 1, decimals: 0 },
    USD: { code: 'USD', symbol: '$', label: 'USD — Đô la Mỹ', rate: 25400, decimals: 2 },
    EUR: { code: 'EUR', symbol: '€', label: 'EUR — Euro', rate: 27600, decimals: 2 },
    JPY: { code: 'JPY', symbol: '¥', label: 'JPY — Yên Nhật', rate: 165, decimals: 0 },
    GBP: { code: 'GBP', symbol: '£', label: 'GBP — Bảng Anh', rate: 32000, decimals: 2 }
  };

  let mode = null;
  let fallbackReason = '';
  let db = null;
  let opening = null;

  function uid() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return 'p-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function toVnd(amount, currency) {
    const cfg = CURRENCIES[currency] || CURRENCIES.VND;
    return Math.round((Number(amount) || 0) * cfg.rate);
  }

  function formatMoney(amount, currency) {
    const cfg = CURRENCIES[currency] || CURRENCIES.VND;
    const value = Number(amount) || 0;
    try {
      return new Intl.NumberFormat('vi-VN', {
        style: 'currency',
        currency: cfg.code,
        minimumFractionDigits: cfg.decimals,
        maximumFractionDigits: cfg.decimals
      }).format(value);
    } catch (error) {
      return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: cfg.decimals }).format(value) + ' ' + cfg.code;
    }
  }

  function normalizeProduct(input) {
    const currency = CURRENCIES[input.currency] ? input.currency : 'VND';
    const price = Math.max(0, Number(input.price) || 0);
    return {
      id: input.id || uid(),
      name: String(input.name || '').trim(),
      image: input.image || 'assets/img/products/placeholder.svg',
      price: price,
      currency: currency,
      category: String(input.category || '').trim() || 'Khác',
      description: String(input.description || '').trim(),
      favorite: Boolean(input.favorite),
      createdAt: input.createdAt || nowIso(),
      updatedAt: nowIso(),
      priceVnd: toVnd(price, currency)
    };
  }

  function openDatabase() {
    if (opening) return opening;
    opening = new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error('Trình duyệt không hỗ trợ IndexedDB.'));
        return;
      }
      let request;
      try {
        request = global.indexedDB.open(DB_NAME, DB_VERSION);
      } catch (error) {
        reject(error);
        return;
      }
      request.onupgradeneeded = function () {
        const database = request.result;
        if (!database.objectStoreNames.contains('products')) {
          const products = database.createObjectStore('products', { keyPath: 'id' });
          products.createIndex('createdAt', 'createdAt', { unique: false });
          products.createIndex('category', 'category', { unique: false });
          products.createIndex('favorite', 'favorite', { unique: false });
        }
        if (!database.objectStoreNames.contains('shoppingList')) {
          database.createObjectStore('shoppingList', { keyPath: 'productId' });
        }
        if (!database.objectStoreNames.contains('comparison')) {
          database.createObjectStore('comparison', { keyPath: 'productId' });
        }
        if (!database.objectStoreNames.contains('meta')) {
          database.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      request.onsuccess = function () {
        const database = request.result;
        database.onversionchange = function () {
          try { database.close(); } catch (error) { /* ignore */ }
          db = null;
          mode = null;
          opening = null;
        };
        resolve(database);
      };
      request.onerror = function () {
        reject(request.error || new Error('Không thể mở cơ sở dữ liệu.'));
      };
      request.onblocked = function () {
        reject(new Error('Cơ sở dữ liệu đang được mở ở một tab khác.'));
      };
    });
    return opening;
  }

  function lsRead(store) {
    try {
      const raw = global.localStorage.getItem(LS_PREFIX + store);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function lsWrite(store, rows) {
    try {
      global.localStorage.setItem(LS_PREFIX + store, JSON.stringify(rows));
    } catch (error) {
      const quota = new Error('Bộ nhớ trình duyệt đã đầy. Hãy xóa bớt ảnh hoặc dùng trình duyệt hỗ trợ IndexedDB.');
      quota.code = 'QUOTA';
      throw quota;
    }
  }

  function idbRequest(store, transactionMode, operation) {
    return new Promise(function (resolve, reject) {
      let transaction;
      try {
        transaction = db.transaction(store, transactionMode);
      } catch (error) {
        reject(error);
        return;
      }
      const objectStore = transaction.objectStore(store);
      let request;
      try {
        request = operation(objectStore);
      } catch (error) {
        reject(error);
        return;
      }
      transaction.oncomplete = function () {
        resolve(request ? request.result : undefined);
      };
      transaction.onerror = function () {
        reject(transaction.error || (request && request.error) || new Error('Lỗi cơ sở dữ liệu.'));
      };
      transaction.onabort = function () {
        reject(transaction.error || new Error('Giao dịch bị hủy.'));
      };
      if (request) {
        request.onerror = function () {
          reject(request.error || new Error('Lỗi cơ sở dữ liệu.'));
        };
      }
    });
  }

  async function getAll(store) {
    if (mode === 'indexeddb') {
      return (await idbRequest(store, 'readonly', function (s) { return s.getAll(); })) || [];
    }
    if (mode === 'localstorage') return lsRead(store);
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function getRecord(store, key) {
    if (mode === 'indexeddb') {
      return idbRequest(store, 'readonly', function (s) { return s.get(key); });
    }
    if (mode === 'localstorage') {
      return lsRead(store).find(function (row) { return row.id === key; });
    }
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function putRecord(store, value) {
    if (mode === 'indexeddb') {
      await idbRequest(store, 'readwrite', function (s) { return s.put(value); });
      return value;
    }
    if (mode === 'localstorage') {
      const rows = lsRead(store);
      const index = rows.findIndex(function (row) { return row.id === value.id; });
      if (index >= 0) rows[index] = value;
      else rows.push(value);
      lsWrite(store, rows);
      return value;
    }
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function deleteRecord(store, key) {
    if (mode === 'indexeddb') {
      await idbRequest(store, 'readwrite', function (s) { return s.delete(key); });
      return;
    }
    if (mode === 'localstorage') {
      lsWrite(store, lsRead(store).filter(function (row) { return row.id !== key; }));
      return;
    }
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function clearStore(store) {
    if (mode === 'indexeddb') {
      await idbRequest(store, 'readwrite', function (s) { return s.clear(); });
      return;
    }
    if (mode === 'localstorage') {
      lsWrite(store, []);
      return;
    }
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function getMeta(key) {
    if (mode === 'indexeddb') {
      const record = await getRecord('meta', key);
      return record ? record.value : undefined;
    }
    if (mode === 'localstorage') {
      try {
        const meta = JSON.parse(global.localStorage.getItem(LS_PREFIX + 'meta') || '{}');
        return meta[key];
      } catch (error) {
        return undefined;
      }
    }
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function setMeta(key, value) {
    if (mode === 'indexeddb') {
      await putRecord('meta', { key: key, value: value });
      return;
    }
    if (mode === 'localstorage') {
      let meta = {};
      try {
        meta = JSON.parse(global.localStorage.getItem(LS_PREFIX + 'meta') || '{}');
      } catch (error) { /* reset */ }
      meta[key] = value;
      try {
        global.localStorage.setItem(LS_PREFIX + 'meta', JSON.stringify(meta));
      } catch (error) {
        throw new Error('Không thể lưu trạng thái ứng dụng.');
      }
      return;
    }
    throw new Error('Cơ sở dữ liệu chưa sẵn sàng.');
  }

  async function init() {
    if (mode) return { mode: mode, fallbackReason: fallbackReason };
    try {
      db = await openDatabase();
      mode = 'indexeddb';
      if (navigator.storage && typeof navigator.storage.persist === 'function') {
        navigator.storage.persist().catch(function () { /* optional */ });
      }
    } catch (error) {
      fallbackReason = error && error.message ? error.message : 'IndexedDB không khả dụng.';
      try {
        global.localStorage.setItem(LS_PREFIX + 'probe', '1');
        global.localStorage.removeItem(LS_PREFIX + 'probe');
        mode = 'localstorage';
      } catch (storageError) {
        mode = 'unavailable';
        fallbackReason += ' Bộ nhớ cục bộ cũng không khả dụng.';
      }
    }
    return { mode: mode, fallbackReason: fallbackReason };
  }

  async function listProducts() {
    const rows = await getAll('products');
    return rows.slice().sort(function (a, b) {
      return new Date(b.createdAt) - new Date(a.createdAt);
    });
  }

  async function getProduct(id) {
    return getRecord('products', id);
  }

  async function saveProduct(input) {
    const product = normalizeProduct(input);
    if (!product.name) throw new Error('Tên sản phẩm không được để trống.');
    await putRecord('products', product);
    return product;
  }

  async function deleteProduct(id) {
    await deleteRecord('products', id);
    await deleteRecord('shoppingList', id);
    await deleteRecord('comparison', id);
  }

  async function toggleFavorite(id) {
    const product = await getProduct(id);
    if (!product) throw new Error('Không tìm thấy sản phẩm.');
    product.favorite = !product.favorite;
    product.updatedAt = nowIso();
    await putRecord('products', product);
    return product;
  }

  async function listShopping() {
    const rows = await getAll('shoppingList');
    return rows.slice().sort(function (a, b) {
      return new Date(b.addedAt) - new Date(a.addedAt);
    });
  }

  async function addToShopping(productId, quantity) {
    const amount = Math.max(1, Math.min(99, Math.floor(Number(quantity) || 1)));
    const existing = await getRecord('shoppingList', productId);
    const record = existing
      ? Object.assign({}, existing, { qty: Math.min(99, existing.qty + amount) })
      : { productId: productId, qty: amount, addedAt: nowIso() };
    await putRecord('shoppingList', record);
    return record;
  }

  async function setShoppingQty(productId, quantity) {
    const qty = Math.floor(Number(quantity) || 0);
    if (qty < 1) {
      await deleteRecord('shoppingList', productId);
      return null;
    }
    const existing = await getRecord('shoppingList', productId);
    if (!existing) return null;
    const record = Object.assign({}, existing, { qty: Math.min(99, qty) });
    await putRecord('shoppingList', record);
    return record;
  }

  async function removeFromShopping(productId) {
    await deleteRecord('shoppingList', productId);
  }

  async function clearShopping() {
    await clearStore('shoppingList');
  }

  async function listComparison() {
    const rows = await getAll('comparison');
    return rows.slice().sort(function (a, b) {
      return new Date(a.addedAt) - new Date(b.addedAt);
    });
  }

  async function toggleComparison(productId) {
    const existing = await getRecord('comparison', productId);
    if (existing) {
      await deleteRecord('comparison', productId);
      return { active: false };
    }
    const rows = await getAll('comparison');
    if (rows.length >= MAX_COMPARE) {
      const error = new Error('Chỉ có thể so sánh tối đa ' + MAX_COMPARE + ' sản phẩm.');
      error.code = 'COMPARE_LIMIT';
      throw error;
    }
    await putRecord('comparison', { productId: productId, addedAt: nowIso() });
    return { active: true };
  }

  async function removeComparison(productId) {
    await deleteRecord('comparison', productId);
  }

  async function clearComparison() {
    await clearStore('comparison');
  }

  async function seedIfNeeded(items) {
    const seeded = await getMeta('seeded');
    if (seeded) return false;
    const existing = await getAll('products');
    let inserted = false;
    if (!existing.length && Array.isArray(items)) {
      for (const item of items) {
        await putRecord('products', normalizeProduct(item));
      }
      inserted = items.length > 0;
    }
    await setMeta('seeded', true);
    return inserted;
  }

  global.ProductDB = {
    init: init,
    getMode: function () { return mode; },
    getFallbackReason: function () { return fallbackReason; },
    CURRENCIES: CURRENCIES,
    MAX_COMPARE: MAX_COMPARE,
    uid: uid,
    toVnd: toVnd,
    formatMoney: formatMoney,
    normalizeProduct: normalizeProduct,
    listProducts: listProducts,
    getProduct: getProduct,
    saveProduct: saveProduct,
    deleteProduct: deleteProduct,
    toggleFavorite: toggleFavorite,
    listShopping: listShopping,
    addToShopping: addToShopping,
    setShoppingQty: setShoppingQty,
    removeFromShopping: removeFromShopping,
    clearShopping: clearShopping,
    listComparison: listComparison,
    toggleComparison: toggleComparison,
    removeComparison: removeComparison,
    clearComparison: clearComparison,
    seedIfNeeded: seedIfNeeded
  };
})(window);
