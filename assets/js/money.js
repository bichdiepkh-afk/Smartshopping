/* ============================================================
   MONEY — currencies, conversion and locale-aware formatting
   Rates are stored as "units per 1 USD" at the time a value was
   saved, so historic amounts never change when display changes.
   ============================================================ */

export const CURRENCIES = [
  { code: 'VND', decimals: 0, symbol: '₫' },
  { code: 'USD', decimals: 2, symbol: '$' },
  { code: 'EUR', decimals: 2, symbol: '€' },
  { code: 'JPY', decimals: 0, symbol: '¥' },
  { code: 'KRW', decimals: 0, symbol: '₩' },
  { code: 'CNY', decimals: 2, symbol: '¥' },
  { code: 'GBP', decimals: 2, symbol: '£' },
  { code: 'THB', decimals: 2, symbol: '฿' },
  { code: 'AUD', decimals: 2, symbol: 'A$' },
  { code: 'CAD', decimals: 2, symbol: 'C$' },
  { code: 'SGD', decimals: 2, symbol: 'S$' },
  { code: 'CHF', decimals: 2, symbol: 'CHF' },
];

export const CURRENCY_CODES = CURRENCIES.map((c) => c.code);

/* Last-resort offline values (units per 1 USD). The UI labels these
   clearly and always prefers the live /api/rates response. */
export const FALLBACK_RATES = {
  USD: 1,
  VND: 25400,
  EUR: 0.92,
  JPY: 151,
  KRW: 1340,
  CNY: 7.2,
  GBP: 0.79,
  THB: 34.5,
  AUD: 1.52,
  CAD: 1.37,
  SGD: 1.34,
  CHF: 0.88,
};

export const LOCALES = {
  vi: 'vi-VN',
  en: 'en-US',
  ja: 'ja-JP',
  ko: 'ko-KR',
  zh: 'zh-CN',
  fr: 'fr-FR',
  es: 'es-ES',
  de: 'de-DE',
  th: 'th-TH',
};

const formatterCache = new Map();

function getFormatter(locale, currency, options) {
  const key = `${locale}|${currency}|${JSON.stringify(options)}`;
  if (!formatterCache.has(key)) {
    const decimals = (CURRENCIES.find((c) => c.code === currency) || { decimals: 2 }).decimals;
    formatterCache.set(
      key,
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: options && options.compact ? 0 : decimals,
        maximumFractionDigits: options && options.compact ? 1 : decimals,
        notation: options && options.compact ? 'compact' : 'standard',
        currencyDisplay: options && options.code ? 'code' : 'symbol',
      }),
    );
  }
  return formatterCache.get(key);
}

/** Format an amount that is already in `currency`. */
export function formatMoney(amount, currency = 'USD', locale = 'en-US', options = {}) {
  const value = Number(amount);
  if (!Number.isFinite(value)) return '—';
  try {
    return getFormatter(locale, currency, options).format(value);
  } catch {
    return `${value.toFixed(2)} ${currency}`;
  }
}

/** Convert using saved "units per USD" rates. */
export function convert(amount, fromRate, toRate) {
  const value = Number(amount);
  const from = Number(fromRate) || 1;
  const to = Number(toRate) || 1;
  if (!Number.isFinite(value)) return 0;
  return (value / from) * to;
}

/** Convert a saved money object into the display currency. */
export function displayValue(money, displayCurrency, rates) {
  if (!money) return 0;
  const toRate = (rates && rates[displayCurrency]) || FALLBACK_RATES[displayCurrency] || 1;
  return convert(money.amount, money.rate || 1, toRate);
}

/** Format a saved money object in the display currency. */
export function displayMoney(money, displayCurrency, rates, locale, options = {}) {
  return formatMoney(displayValue(money, displayCurrency, rates), displayCurrency, locale, options);
}

/** Format a saved money object in its own original currency. */
export function originalMoney(money, locale, options = {}) {
  if (!money) return '—';
  return formatMoney(money.amount, money.currency, locale, options);
}

export function rateFor(currency, rates) {
  return (rates && rates[currency]) || FALLBACK_RATES[currency] || 1;
}

/** Example: "1 USD = 25,400 VND" */
export function formatRate(from, to, rates, locale) {
  const value = convert(1, rateFor(from, rates), rateFor(to, rates));
  const decimals = ['VND', 'JPY', 'KRW'].includes(to) ? 0 : value < 10 ? 4 : 2;
  const formatted = new Intl.NumberFormat(locale, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
  return `1 ${from} = ${formatted} ${to}`;
}

export function formatNumber(value, locale, options = {}) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(locale, options).format(n);
}

export function formatPercent(value, locale, decimals = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return new Intl.NumberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(n);
}

export function formatDate(iso, locale, options = {}) {
  if (!iso) return '—';
  const date = typeof iso === 'string' ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...options,
  }).format(date);
}

export function formatDateTime(iso, locale) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function monthKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(key, locale, style = 'long') {
  const [year, month] = String(key).split('-').map(Number);
  if (!year || !month) return key;
  return new Intl.DateTimeFormat(locale, { month: style, year: 'numeric' }).format(new Date(year, month - 1, 1));
}

export function shiftMonth(key, delta) {
  const [year, month] = String(key).split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return monthKey(date);
}

export function currencyName(code, locale) {
  try {
    return new Intl.DisplayNames([locale], { type: 'currency' }).of(code) || code;
  } catch {
    return code;
  }
}

export function sumMoney(items, displayCurrency, rates) {
  return items.reduce((total, item) => total + displayValue(item, displayCurrency, rates), 0);
}
