/* =========================================================
   Currency catalogue, parsing and conversion
   Rates are stored as: 1 unit of currency = N Vietnamese dong.
   Defaults are editable reference values, never presented as live rates.
   ========================================================= */

(function (global) {
  "use strict";

  const LOCALE = "vi-VN";

  const CURRENCIES = Object.freeze([
    Object.freeze({ code: "VND", name: "Việt Nam đồng", symbol: "₫", decimals: 0, defaultRateToVnd: 1 }),
    Object.freeze({ code: "USD", name: "Đô la Mỹ", symbol: "$", decimals: 2, defaultRateToVnd: 25000 }),
    Object.freeze({ code: "EUR", name: "Euro", symbol: "€", decimals: 2, defaultRateToVnd: 27000 }),
    Object.freeze({ code: "JPY", name: "Yên Nhật", symbol: "¥", decimals: 0, defaultRateToVnd: 170 }),
    Object.freeze({ code: "GBP", name: "Bảng Anh", symbol: "£", decimals: 2, defaultRateToVnd: 31500 }),
    Object.freeze({ code: "AUD", name: "Đô la Úc", symbol: "A$", decimals: 2, defaultRateToVnd: 16500 }),
    Object.freeze({ code: "CAD", name: "Đô la Canada", symbol: "C$", decimals: 2, defaultRateToVnd: 18000 }),
    Object.freeze({ code: "SGD", name: "Đô la Singapore", symbol: "S$", decimals: 2, defaultRateToVnd: 18500 }),
    Object.freeze({ code: "THB", name: "Baht Thái", symbol: "฿", decimals: 2, defaultRateToVnd: 700 }),
    Object.freeze({ code: "CNY", name: "Nhân dân tệ", symbol: "¥", decimals: 2, defaultRateToVnd: 3450 }),
    Object.freeze({ code: "KRW", name: "Won Hàn Quốc", symbol: "₩", decimals: 0, defaultRateToVnd: 18 }),
    Object.freeze({ code: "TWD", name: "Đô la Đài Loan", symbol: "NT$", decimals: 0, defaultRateToVnd: 780 })
  ]);

  const BY_CODE = new Map(CURRENCIES.map((currency) => [currency.code, currency]));

  const DEFAULT_RATES = Object.freeze(
    CURRENCIES.reduce((rates, currency) => {
      rates[currency.code] = currency.defaultRateToVnd;
      return rates;
    }, {})
  );

  function getCurrency(code) {
    return BY_CODE.get(String(code || "").toUpperCase()) || null;
  }

  function isSupported(code) {
    return BY_CODE.has(String(code || "").toUpperCase());
  }

  function getDefaultRates() {
    return { ...DEFAULT_RATES };
  }

  function normalizeRate(value) {
    const parsed = typeof value === "string" ? parseAmount(value) : Number(value);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  /**
   * Convert between any two supported currencies using VND as the pivot.
   * Returns null when a rate is missing or invalid.
   */
  function convert(amount, fromCode, toCode, rates) {
    if (!Number.isFinite(amount)) return null;

    const from = getCurrency(fromCode);
    const to = getCurrency(toCode);
    if (!from || !to) return null;

    const rateFrom = normalizeRate(rates && rates[from.code]);
    const rateTo = normalizeRate(rates && rates[to.code]);
    if (!rateFrom || !rateTo) return null;

    return (amount * rateFrom) / rateTo;
  }

  function formatMoney(amount, code, options) {
    const currency = getCurrency(code);
    if (!currency || !Number.isFinite(amount)) return "—";

    const decimals =
      options && Number.isInteger(options.decimals)
        ? Math.max(0, Math.min(6, options.decimals))
        : currency.decimals;

    try {
      return new Intl.NumberFormat(LOCALE, {
        style: "currency",
        currency: currency.code,
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals
      }).format(amount);
    } catch (error) {
      return `${formatNumber(amount, decimals)} ${currency.symbol}`;
    }
  }

  function formatNumber(amount, maxDecimals) {
    if (!Number.isFinite(amount)) return "—";

    const decimals =
      Number.isInteger(maxDecimals) && maxDecimals >= 0 ? maxDecimals : 2;

    return new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals
    }).format(amount);
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) return "—";
    return `${new Intl.NumberFormat(LOCALE, {
      minimumFractionDigits: 0,
      maximumFractionDigits: 1
    }).format(value)}%`;
  }

  function formatRate(rate, currencyCode) {
    return `1 ${String(currencyCode).toUpperCase()} = ${formatMoney(rate, "VND", {
      decimals: 0
    })}`;
  }

  /**
   * Parse a human-entered amount. Supports Vietnamese ("1.234.567,89")
   * and international ("1,234,567.89") grouping.
   */
  function parseAmount(raw) {
    if (typeof raw === "number") {
      return Number.isFinite(raw) ? raw : null;
    }
    if (typeof raw !== "string") return null;

    let text = raw.trim().replace(/\s|\u00a0/g, "");
    if (!text) return null;

    text = text.replace(/[^\d.,-]/g, "");
    if (!text || text === "-" || text === "." || text === ",") return null;

    const negative = text.startsWith("-");
    text = text.replace(/-/g, "");
    if (!text) return null;

    const lastDot = text.lastIndexOf(".");
    const lastComma = text.lastIndexOf(",");
    let decimalSeparator = "";

    if (lastDot !== -1 && lastComma !== -1) {
      decimalSeparator = lastDot > lastComma ? "." : ",";
    } else if (lastDot !== -1 || lastComma !== -1) {
      const separator = lastDot !== -1 ? "." : ",";
      const parts = text.split(separator);
      const tail = parts[parts.length - 1];

      // "12.99" / "1,5" are decimals; "1.234.567" is grouping.
      if (parts.length === 2 && tail.length > 0 && tail.length <= 2) {
        decimalSeparator = separator;
      }
    }

    let normalized;
    if (decimalSeparator) {
      const index = text.lastIndexOf(decimalSeparator);
      const integerPart = text.slice(0, index).replace(/[.,]/g, "");
      const fractionPart = text.slice(index + 1).replace(/[.,]/g, "");
      normalized = `${integerPart || "0"}.${fractionPart || "0"}`;
    } else {
      normalized = text.replace(/[.,]/g, "");
    }

    const value = Number(normalized);
    if (!Number.isFinite(value)) return null;

    return negative ? -value : value;
  }

  function toVnd(amount, currencyCode, rates) {
    return convert(amount, currencyCode, "VND", rates);
  }

  global.SoGia = global.SoGia || {};
  global.SoGia.currency = {
    LOCALE,
    CURRENCIES,
    DEFAULT_RATES,
    getCurrency,
    isSupported,
    getDefaultRates,
    normalizeRate,
    convert,
    toVnd,
    formatMoney,
    formatNumber,
    formatPercent,
    formatRate,
    parseAmount
  };
})(window);
