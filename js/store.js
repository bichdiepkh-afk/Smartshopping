/* SmartSpend – shared data layer
 * All pages read/write the same localStorage document so budgets, purchases,
 * shopping lists and analytics always stay in sync.
 */
(function () {
  'use strict';

  const KEY = 'smartspend.data.v1';
  const VERSION = 1;

  const CURRENCY_META = {
    VND: { code: 'VND', name: 'Việt Nam đồng', symbol: '₫', decimals: 0, position: 'suffix', step: 1000 },
    USD: { code: 'USD', name: 'Đô la Mỹ', symbol: '$', decimals: 2, position: 'prefix', step: 0.01 },
    EUR: { code: 'EUR', name: 'Euro', symbol: '€', decimals: 2, position: 'prefix', step: 0.01 },
    JPY: { code: 'JPY', name: 'Yên Nhật', symbol: '¥', decimals: 0, position: 'prefix', step: 1 },
    GBP: { code: 'GBP', name: 'Bảng Anh', symbol: '£', decimals: 2, position: 'prefix', step: 0.01 },
    KRW: { code: 'KRW', name: 'Won Hàn Quốc', symbol: '₩', decimals: 0, position: 'prefix', step: 1 }
  };

  /* Rates are expressed in VND per 1 unit of the currency.
   * Every cross-currency conversion goes through this single table:
   *   amount(to) = amount(from) × rate(from) / rate(to)
   */
  const DEFAULT_RATES = {
    VND: 1,
    USD: 25000,
    EUR: 27200,
    JPY: 165,
    GBP: 31800,
    KRW: 18.5
  };

  const DEFAULT_SETTINGS = {
    baseCurrency: 'VND',
    rates: { ...DEFAULT_RATES },
    ratesUpdatedAt: '',
    activeBudgetId: null
  };

  const pad = (n) => String(n).padStart(2, '0');
  const isoOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (iso) => {
    const [y, m, d] = String(iso).split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  };
  const todayISO = () => isoOf(new Date());
  const monthStartISO = (date = new Date()) => isoOf(new Date(date.getFullYear(), date.getMonth(), 1));
  const monthEndISO = (date = new Date()) => isoOf(new Date(date.getFullYear(), date.getMonth() + 1, 0));

  function diffDays(a, b) {
    const A = parseISO(a);
    const B = parseISO(b);
    const utcA = Date.UTC(A.getFullYear(), A.getMonth(), A.getDate());
    const utcB = Date.UTC(B.getFullYear(), B.getMonth(), B.getDate());
    return Math.round((utcB - utcA) / 86400000);
  }

  function addDaysISO(iso, days) {
    const d = parseISO(iso);
    d.setDate(d.getDate() + days);
    return isoOf(d);
  }

  function daysBetween(start, end) {
    const total = diffDays(start, end);
    if (total < 0) return [];
    const out = [];
    for (let i = 0; i <= total; i++) out.push(addDaysISO(start, i));
    return out;
  }

  function formatDate(iso) {
    if (!iso) return '—';
    return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(parseISO(iso));
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(parseISO(iso));
  }

  function formatDateRange(start, end) {
    return `${formatDate(start)} – ${formatDate(end)}`;
  }

  function formatMonth(iso) {
    if (!iso) return '—';
    return `Tháng ${parseISO(iso).getMonth() + 1}/${parseISO(iso).getFullYear()}`;
  }

  function formatMonthKey(iso) {
    return String(iso).slice(0, 7);
  }

  function decimalsFor(code) {
    return CURRENCY_META[code] ? CURRENCY_META[code].decimals : 2;
  }

  function roundMoney(amount, code) {
    const d = decimalsFor(code);
    const f = Math.pow(10, d);
    return Math.round((Number(amount) + Number.EPSILON) * f) / f;
  }

  function formatMoney(amount, code) {
    const currency = CURRENCY_META[code] ? code : 'VND';
    const meta = CURRENCY_META[currency];
    const value = Number.isFinite(Number(amount)) ? Number(amount) : 0;
    const negative = value < 0;
    const formatted = new Intl.NumberFormat('vi-VN', {
      minimumFractionDigits: meta.decimals,
      maximumFractionDigits: meta.decimals
    }).format(Math.abs(value));
    const body = meta.position === 'suffix' ? `${formatted} ${meta.symbol}` : `${meta.symbol}${formatted}`;
    return negative ? `-${body}` : body;
  }

  function formatCompact(amount) {
    const value = Number(amount) || 0;
    const abs = Math.abs(value);
    const sign = value < 0 ? '-' : '';
    if (abs >= 1e9) return `${sign}${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(abs / 1e9)} tỷ`;
    if (abs >= 1e6) return `${sign}${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(abs / 1e6)} tr`;
    if (abs >= 1e3) return `${sign}${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(abs / 1e3)}k`;
    return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(value);
  }

  function formatPercent(value, digits = 1) {
    if (!Number.isFinite(value)) return '—';
    return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(value)}%`;
  }

  function formatNumber(value, digits = 0) {
    return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: digits }).format(Number(value) || 0);
  }

  function convert(amount, from, to) {
    const value = Number(amount) || 0;
    const source = CURRENCY_META[from] ? from : 'VND';
    const target = CURRENCY_META[to] ? to : 'VND';
    const rates = state.settings.rates;
    const sourceRate = Number(rates[source]) > 0 ? Number(rates[source]) : DEFAULT_RATES[source];
    const targetRate = Number(rates[target]) > 0 ? Number(rates[target]) : DEFAULT_RATES[target];
    return (value * sourceRate) / targetRate;
  }

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function dayThisMonth(offset) {
    const now = new Date();
    const day = Math.max(1, now.getDate() - offset);
    return isoOf(new Date(now.getFullYear(), now.getMonth(), day));
  }

  function dayLastMonth(day) {
    const now = new Date();
    const last = new Date(now.getFullYear(), now.getMonth() - 1, day);
    return isoOf(last);
  }

  function seed() {
    const now = new Date();
    const start = monthStartISO(now);
    const end = monthEndISO(now);
    const prevStart = isoOf(new Date(now.getFullYear(), now.getMonth() - 1, 1));
    const prevEnd = isoOf(new Date(now.getFullYear(), now.getMonth(), 0));
    const createdAt = new Date().toISOString();

    const categories = [
      { id: 'food', name: 'Thực phẩm', icon: '🛒', color: '#0d9488' },
      { id: 'household', name: 'Nhà cửa', icon: '🏠', color: '#3b82f6' },
      { id: 'transport', name: 'Đi lại', icon: '🚌', color: '#f59e0b' },
      { id: 'entertainment', name: 'Giải trí', icon: '🎬', color: '#8b5cf6' },
      { id: 'other', name: 'Khác', icon: '📦', color: '#64748b' }
    ];

    const budgets = [
      {
        id: 'budget-current',
        name: 'Ngân sách tháng này',
        total: 2000000,
        currency: 'VND',
        startDate: start,
        endDate: end,
        allocations: {
          food: 850000,
          household: 400000,
          transport: 300000,
          entertainment: 250000,
          other: 200000
        },
        createdAt,
        updatedAt: createdAt
      },
      {
        id: 'budget-previous',
        name: 'Ngân sách tháng trước',
        total: 1500000,
        currency: 'VND',
        startDate: prevStart,
        endDate: prevEnd,
        allocations: {
          food: 600000,
          household: 400000,
          transport: 250000,
          entertainment: 150000,
          other: 100000
        },
        createdAt,
        updatedAt: createdAt
      }
    ];

    const item = (id, name, categoryId, qty, unitPrice, currency) => ({
      id, name, categoryId, qty, unitPrice, currency
    });

    const purchases = [
      {
        id: 'purchase-1',
        date: dayThisMonth(16),
        note: 'Đi chợ cuối tuần',
        items: [
          item('pi-1', 'Gạo ST25 5kg', 'food', 1, 180000, 'VND'),
          item('pi-2', 'Thịt bò', 'food', 1, 220000, 'VND'),
          item('pi-3', 'Rau củ tươi', 'food', 1, 80000, 'VND'),
          item('pi-4', 'Trứng gà', 'food', 1, 40000, 'VND')
        ]
      },
      {
        id: 'purchase-2',
        date: dayThisMonth(12),
        note: 'Siêu thị gia đình',
        items: [
          item('pi-5', 'Nước giặt', 'household', 1, 180000, 'VND'),
          item('pi-6', 'Giấy vệ sinh', 'household', 1, 70000, 'VND'),
          item('pi-7', 'Sữa tươi', 'food', 1, 30000, 'VND')
        ]
      },
      {
        id: 'purchase-3',
        date: dayThisMonth(8),
        note: 'Cà phê & xem phim',
        items: [
          item('pi-8', 'Cà phê cuối tuần', 'entertainment', 1, 50000, 'VND'),
          item('pi-9', 'Vé xem phim', 'entertainment', 1, 50000, 'VND')
        ]
      },
      {
        id: 'purchase-4',
        date: dayThisMonth(5),
        note: 'Đổ xăng xe máy',
        items: [item('pi-10', 'Xăng RON95', 'transport', 1, 150000, 'VND')]
      },
      {
        id: 'purchase-5',
        date: dayThisMonth(3),
        note: 'Gói lưu trữ đám mây',
        items: [item('pi-11', 'Lưu trữ trực tuyến 200GB', 'other', 1, 2, 'USD')]
      },
      {
        id: 'purchase-6',
        date: dayThisMonth(1),
        note: 'Ăn trưa văn phòng',
        items: [item('pi-12', 'Cơm trưa', 'food', 1, 150000, 'VND')]
      },
      {
        id: 'purchase-prev-1',
        date: dayLastMonth(5),
        note: 'Đi chợ đầu tháng',
        items: [
          item('pi-13', 'Thực phẩm thiết yếu', 'food', 1, 700000, 'VND')
        ]
      },
      {
        id: 'purchase-prev-2',
        date: dayLastMonth(12),
        note: 'Mua đồ gia dụng',
        items: [
          item('pi-14', 'Nồi cơm điện', 'household', 1, 500000, 'VND')
        ]
      },
      {
        id: 'purchase-prev-3',
        date: dayLastMonth(20),
        note: 'Cuối tuần giải trí',
        items: [
          item('pi-15', 'Vé công viên & ăn tối', 'entertainment', 1, 420000, 'VND')
        ]
      }
    ];

    const shoppingList = [
      { id: 'sl-1', name: 'Trái cây tươi', categoryId: 'food', qty: 1, unitPrice: 120000, currency: 'VND', checked: false, createdAt: todayISO() },
      { id: 'sl-2', name: 'Sữa chua', categoryId: 'food', qty: 2, unitPrice: 18000, currency: 'VND', checked: false, createdAt: todayISO() },
      { id: 'sl-3', name: 'Bột giặt', categoryId: 'household', qty: 1, unitPrice: 165000, currency: 'VND', checked: false, createdAt: todayISO() },
      { id: 'sl-4', name: 'Nước mắm', categoryId: 'food', qty: 1, unitPrice: 45000, currency: 'VND', checked: false, createdAt: todayISO() },
      { id: 'sl-5', name: 'Nạp thẻ xe buýt', categoryId: 'transport', qty: 1, unitPrice: 100000, currency: 'VND', checked: false, createdAt: todayISO() }
    ];

    return {
      version: VERSION,
      settings: {
        ...DEFAULT_SETTINGS,
        rates: { ...DEFAULT_RATES },
        ratesUpdatedAt: todayISO(),
        activeBudgetId: 'budget-current'
      },
      categories,
      budgets,
      purchases,
      shoppingList
    };
  }

  function load() {
    let stored = null;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) stored = JSON.parse(raw);
    } catch (error) {
      console.warn('SmartSpend: không đọc được localStorage, dùng dữ liệu tạm.', error);
    }

    if (!stored || stored.version !== VERSION || !Array.isArray(stored.categories) ||
        !Array.isArray(stored.budgets) || !Array.isArray(stored.purchases) ||
        !Array.isArray(stored.shoppingList)) {
      stored = seed();
      persist(stored);
      return stored;
    }

    stored.settings = { ...DEFAULT_SETTINGS, ...(stored.settings || {}) };
    stored.settings.rates = { ...DEFAULT_RATES, ...(stored.settings.rates || {}) };
    if (!CURRENCY_META[stored.settings.baseCurrency]) stored.settings.baseCurrency = 'VND';
    if (!stored.settings.ratesUpdatedAt) stored.settings.ratesUpdatedAt = todayISO();
    return stored;
  }

  function persist(target) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(target));
      return true;
    } catch (error) {
      console.warn('SmartSpend: không lưu được dữ liệu.', error);
      return false;
    }
  }

  let state = load();

  function save() {
    return persist(state);
  }

  /* ---------------- Settings & currencies ---------------- */

  function getSettings() {
    return { ...state.settings, rates: { ...state.settings.rates } };
  }

  function getBaseCurrency() {
    return state.settings.baseCurrency;
  }

  function getCurrencies() {
    return Object.keys(CURRENCY_META).map((code) => ({
      ...CURRENCY_META[code],
      rate: Number(state.settings.rates[code]) || DEFAULT_RATES[code]
    }));
  }

  function getCurrencyMeta(code) {
    return CURRENCY_META[code] || CURRENCY_META.VND;
  }

  function getRate(code) {
    return Number(state.settings.rates[code]) || DEFAULT_RATES[code] || 1;
  }

  function getRates() {
    return { ...state.settings.rates };
  }

  function updateCurrencySettings({ baseCurrency, rates }) {
    if (baseCurrency && CURRENCY_META[baseCurrency]) state.settings.baseCurrency = baseCurrency;
    if (rates) {
      const next = { ...state.settings.rates };
      Object.keys(CURRENCY_META).forEach((code) => {
        const value = Number(rates[code]);
        if (Number.isFinite(value) && value > 0) next[code] = value;
      });
      next.VND = 1;
      state.settings.rates = next;
    }
    state.settings.ratesUpdatedAt = todayISO();
    save();
    return getSettings();
  }

  function resetRates() {
    state.settings.rates = { ...DEFAULT_RATES };
    state.settings.ratesUpdatedAt = todayISO();
    save();
    return getRates();
  }

  /* ---------------- Categories ---------------- */

  function getCategories() {
    return state.categories;
  }

  function getCategory(id) {
    return state.categories.find((category) => category.id === id) || null;
  }

  /* ---------------- Purchases ---------------- */

  function getPurchases() {
    return state.purchases;
  }

  function purchaseTotal(purchase, currency) {
    const target = currency || getBaseCurrency();
    return (purchase.items || []).reduce(
      (sum, item) => sum + convert((Number(item.qty) || 0) * (Number(item.unitPrice) || 0), item.currency, target),
      0
    );
  }

  function purchaseOriginalTotal(purchase) {
    const items = purchase.items || [];
    if (!items.length) return null;
    const currency = items[0].currency;
    if (!items.every((item) => item.currency === currency)) return null;
    return {
      currency,
      amount: items.reduce((sum, item) => sum + (Number(item.qty) || 0) * (Number(item.unitPrice) || 0), 0)
    };
  }

  function getPurchasesInRange(start, end) {
    return state.purchases.filter((purchase) => purchase.date >= start && purchase.date <= end);
  }

  function addPurchase({ date, note, items }) {
    const cleanItems = (items || [])
      .filter((item) => item && item.name && Number(item.qty) > 0)
      .map((item) => ({
        id: item.id || uid('pi'),
        name: String(item.name).trim(),
        categoryId: getCategory(item.categoryId) ? item.categoryId : 'other',
        qty: Number(item.qty),
        unitPrice: Math.max(0, Number(item.unitPrice) || 0),
        currency: CURRENCY_META[item.currency] ? item.currency : 'VND'
      }));
    if (!cleanItems.length) return null;
    const purchase = {
      id: uid('purchase'),
      date: date || todayISO(),
      note: String(note || 'Giao dịch mới').trim(),
      items: cleanItems
    };
    state.purchases.unshift(purchase);
    save();
    return purchase;
  }

  function deletePurchase(id) {
    const before = state.purchases.length;
    state.purchases = state.purchases.filter((purchase) => purchase.id !== id);
    if (state.purchases.length !== before) save();
    return state.purchases.length !== before;
  }

  function summarizePurchases(purchases, currency) {
    const target = currency || getBaseCurrency();
    const byCategory = {};
    const byDate = {};
    const byCurrency = {};
    let total = 0;
    let itemCount = 0;

    purchases.forEach((purchase) => {
      (purchase.items || []).forEach((item) => {
        const original = (Number(item.qty) || 0) * (Number(item.unitPrice) || 0);
        const amount = convert(original, item.currency, target);
        total += amount;
        itemCount += 1;
        byCategory[item.categoryId] = (byCategory[item.categoryId] || 0) + amount;
        byDate[purchase.date] = (byDate[purchase.date] || 0) + amount;
        if (!byCurrency[item.currency]) byCurrency[item.currency] = { count: 0, original: 0, converted: 0 };
        byCurrency[item.currency].count += 1;
        byCurrency[item.currency].original += original;
        byCurrency[item.currency].converted += amount;
      });
    });

    return {
      total,
      byCategory,
      byDate,
      byCurrency,
      purchaseCount: purchases.length,
      itemCount
    };
  }

  /* ---------------- Budgets ---------------- */

  function getBudgets() {
    return state.budgets
      .slice()
      .sort((a, b) => {
        if (a.endDate === b.endDate) return a.startDate < b.startDate ? 1 : -1;
        return a.endDate < b.endDate ? 1 : -1;
      });
  }

  function getBudgetById(id) {
    return state.budgets.find((budget) => budget.id === id) || null;
  }

  function getActiveBudget() {
    const budgets = getBudgets();
    if (!budgets.length) return null;
    let active = budgets.find((budget) => budget.id === state.settings.activeBudgetId);
    if (active) return active;
    const today = todayISO();
    active = budgets.find((budget) => today >= budget.startDate && today <= budget.endDate) || budgets[0];
    return active;
  }

  function setActiveBudget(id) {
    if (!getBudgetById(id)) return false;
    state.settings.activeBudgetId = id;
    save();
    return true;
  }

  function saveBudget(budget) {
    const clean = {
      id: budget.id || uid('budget'),
      name: String(budget.name || 'Ngân sách').trim(),
      total: Math.max(0, Number(budget.total) || 0),
      currency: CURRENCY_META[budget.currency] ? budget.currency : 'VND',
      startDate: budget.startDate,
      endDate: budget.endDate,
      allocations: { ...(budget.allocations || {}) },
      createdAt: budget.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const index = state.budgets.findIndex((entry) => entry.id === clean.id);
    if (index >= 0) state.budgets[index] = clean;
    else state.budgets.push(clean);
    state.settings.activeBudgetId = clean.id;
    save();
    return clean;
  }

  function deleteBudget(id) {
    const before = state.budgets.length;
    state.budgets = state.budgets.filter((budget) => budget.id !== id);
    if (state.budgets.length === before) return false;
    if (state.settings.activeBudgetId === id) {
      state.settings.activeBudgetId = getBudgets()[0] ? getBudgets()[0].id : null;
    }
    save();
    return true;
  }

  function getBudgetSummary(budget) {
    if (!budget) return null;
    const spentByCategory = {};
    let spent = 0;
    let purchaseCount = 0;

    state.purchases.forEach((purchase) => {
      if (purchase.date < budget.startDate || purchase.date > budget.endDate) return;
      let used = false;
      (purchase.items || []).forEach((item) => {
        const amount = convert(
          (Number(item.qty) || 0) * (Number(item.unitPrice) || 0),
          item.currency,
          budget.currency
        );
        spent += amount;
        used = true;
        spentByCategory[item.categoryId] = (spentByCategory[item.categoryId] || 0) + amount;
      });
      if (used) purchaseCount += 1;
    });

    const allocations = budget.allocations || {};
    const allocated = state.categories.reduce((sum, category) => sum + (Number(allocations[category.id]) || 0), 0);
    const total = Number(budget.total) || 0;
    const remaining = total - spent;
    const usage = total > 0 ? (spent / total) * 100 : 0;

    const categories = state.categories.map((category) => {
      const allocation = Number(allocations[category.id]) || 0;
      const categorySpent = spentByCategory[category.id] || 0;
      const categoryRemaining = allocation - categorySpent;
      const ratio = allocation > 0 ? (categorySpent / allocation) * 100 : (categorySpent > 0 ? Infinity : 0);
      let tone = 'ok';
      let label = 'Trong hạn mức';
      if (allocation <= 0) {
        tone = categorySpent > 0 ? 'danger' : 'muted';
        label = categorySpent > 0 ? 'Chi ngoài phân bổ' : 'Chưa phân bổ';
      } else if (ratio > 100.0001) {
        tone = 'danger';
        label = 'Vượt hạn mức';
      } else if (ratio >= 99.9999) {
        tone = 'danger';
        label = 'Đã dùng hết';
      } else if (ratio >= 80) {
        tone = 'warn';
        label = 'Sắp chạm hạn mức';
      }
      return {
        category,
        allocated: allocation,
        spent: categorySpent,
        remaining: categoryRemaining,
        ratio,
        tone,
        label
      };
    });

    return {
      budget,
      spent,
      total,
      remaining,
      usage,
      allocated,
      unallocated: total - allocated,
      purchaseCount,
      categories,
      spentByCategory
    };
  }

  function getPeriodInfo(budget) {
    if (!budget) return null;
    const today = todayISO();
    const totalDays = Math.max(1, diffDays(budget.startDate, budget.endDate) + 1);
    const elapsedRaw = diffDays(budget.startDate, today) + 1;
    const elapsedDays = Math.min(Math.max(elapsedRaw, 0), totalDays);
    const elapsedPct = totalDays > 0 ? (elapsedDays / totalDays) * 100 : 0;
    const daysLeft = today < budget.startDate
      ? totalDays
      : (today > budget.endDate ? 0 : diffDays(today, budget.endDate) + 1);
    const status = today < budget.startDate ? 'upcoming' : (today > budget.endDate ? 'ended' : 'active');
    return {
      totalDays,
      elapsedDays,
      elapsedPct,
      daysLeft,
      status,
      today
    };
  }

  function usageStatus(percent) {
    const value = Number(percent) || 0;
    if (value > 100.0001) return { tone: 'danger', label: 'Vượt hạn mức' };
    if (value >= 99.9999) return { tone: 'danger', label: 'Đã dùng hết' };
    if (value >= 80) return { tone: 'warn', label: 'Sắp chạm hạn mức' };
    return { tone: 'ok', label: 'Trong tầm kiểm soát' };
  }

  function periodStatusLabel(status) {
    if (status === 'upcoming') return 'Sắp bắt đầu';
    if (status === 'ended') return 'Đã kết thúc';
    return 'Đang diễn ra';
  }

  /* ---------------- Shopping list ---------------- */

  function getShoppingList() {
    return state.shoppingList;
  }

  function getListItemTotal(item, currency) {
    return convert((Number(item.qty) || 0) * (Number(item.unitPrice) || 0), item.currency, currency || getBaseCurrency());
  }

  function addListItem(data) {
    const clean = {
      id: uid('sl'),
      name: String(data.name || '').trim(),
      categoryId: getCategory(data.categoryId) ? data.categoryId : 'other',
      qty: Math.max(1, Number(data.qty) || 1),
      unitPrice: Math.max(0, Number(data.unitPrice) || 0),
      currency: CURRENCY_META[data.currency] ? data.currency : 'VND',
      checked: false,
      createdAt: todayISO()
    };
    if (!clean.name) return null;
    state.shoppingList.push(clean);
    save();
    return clean;
  }

  function updateListItem(id, patch) {
    const item = state.shoppingList.find((entry) => entry.id === id);
    if (!item) return null;
    Object.assign(item, patch);
    if (patch.qty !== undefined) item.qty = Math.max(1, Number(patch.qty) || 1);
    if (patch.unitPrice !== undefined) item.unitPrice = Math.max(0, Number(patch.unitPrice) || 0);
    if (patch.categoryId && !getCategory(patch.categoryId)) item.categoryId = 'other';
    if (patch.currency && !CURRENCY_META[patch.currency]) item.currency = 'VND';
    save();
    return item;
  }

  function deleteListItem(id) {
    const before = state.shoppingList.length;
    state.shoppingList = state.shoppingList.filter((item) => item.id !== id);
    if (state.shoppingList.length !== before) save();
    return state.shoppingList.length !== before;
  }

  function checkoutItems(ids) {
    const selected = state.shoppingList.filter((item) => ids.includes(item.id));
    if (!selected.length) return null;
    const purchase = addPurchase({
      date: todayISO(),
      note: 'Mua từ danh sách mua sắm',
      items: selected.map((item) => ({
        name: item.name,
        categoryId: item.categoryId,
        qty: item.qty,
        unitPrice: item.unitPrice,
        currency: item.currency
      }))
    });
    if (!purchase) return null;
    state.shoppingList = state.shoppingList.filter((item) => !ids.includes(item.id));
    save();
    return purchase;
  }

  function resetDemoData() {
    state = seed();
    save();
    return state;
  }

  window.Store = {
    KEY,
    CURRENCY_META,
    DEFAULT_RATES,
    todayISO,
    monthStartISO,
    monthEndISO,
    addDaysISO,
    daysBetween,
    diffDays,
    parseISO,
    formatDate,
    formatDateShort,
    formatDateRange,
    formatMonth,
    formatMonthKey,
    formatMoney,
    formatCompact,
    formatPercent,
    formatNumber,
    decimalsFor,
    roundMoney,
    convert,
    getSettings,
    getBaseCurrency,
    getCurrencies,
    getCurrencyMeta,
    getRate,
    getRates,
    updateCurrencySettings,
    resetRates,
    getCategories,
    getCategory,
    getPurchases,
    getPurchasesInRange,
    purchaseTotal,
    purchaseOriginalTotal,
    addPurchase,
    deletePurchase,
    summarizePurchases,
    getBudgets,
    getBudgetById,
    getActiveBudget,
    setActiveBudget,
    saveBudget,
    deleteBudget,
    getBudgetSummary,
    getPeriodInfo,
    usageStatus,
    periodStatusLabel,
    getShoppingList,
    getListItemTotal,
    addListItem,
    updateListItem,
    deleteListItem,
    checkoutItems,
    resetDemoData,
    uid,
    clone
  };
})();
