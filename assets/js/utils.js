/* ============================================================
   UTILITIES — formatting, DOM, dates, files
   ============================================================ */

const VND_PER_USD = 25400;
let prefs = { currency: 'VND', compact: false };

export function setFormatPrefs(next = {}) {
  prefs = { ...prefs, ...next };
}

export function getFormatPrefs() {
  return { ...prefs };
}

export function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function escapeAttr(value = '') {
  return escapeHtml(value).replace(/`/g, '&#096;');
}

export function formatCurrency(value, { compact = prefs.compact, currency = prefs.currency, sign = false } = {}) {
  const n = Number(value) || 0;
  const converted = currency === 'USD' ? n / VND_PER_USD : n;
  const prefix = sign && converted > 0 ? '+' : '';
  const minus = converted < 0 ? '−' : '';

  if (compact) {
    const abs = Math.abs(converted);
    const sym = currency === 'USD' ? '$' : '₫';
    const format = (v, suffix) => {
      const fixed = v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(1);
      return `${minus}${prefix}${sym}${fixed.replace(/\.0$/, '')}${suffix}`;
    };
    if (abs >= 1e9) return format(abs / 1e9, 'B');
    if (abs >= 1e6) return format(abs / 1e6, 'M');
    if (abs >= 1e3) return format(abs / 1e3, 'K');
    return `${minus}${prefix}${sym}${Math.round(abs)}`;
  }

  if (currency === 'USD') {
    return `${minus}${prefix}${new Intl.NumberFormat('en-US', {
      style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(Math.abs(converted))}`;
  }

  const formatted = new Intl.NumberFormat('vi-VN', {
    style: 'currency', currency: 'VND', maximumFractionDigits: 0,
  }).format(Math.abs(converted));
  return `${minus}${prefix}${formatted}`;
}

export function formatNumber(value, opts = {}) {
  return new Intl.NumberFormat('en-US', opts).format(Number(value) || 0);
}

export function formatCompactNumber(value) {
  const n = Number(value) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(1).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(Math.round(n));
}

export function formatPercent(value, digits = 0) {
  return `${Number(value).toFixed(digits)}%`;
}

export function formatDate(input, style = 'medium') {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return '—';
  const opts = {
    short: { month: 'short', day: 'numeric' },
    medium: { month: 'short', day: 'numeric', year: 'numeric' },
    long: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
    month: { month: 'short', year: 'numeric' },
    time: { hour: 'numeric', minute: '2-digit' },
  }[style] || { month: 'short', day: 'numeric', year: 'numeric' };
  return new Intl.DateTimeFormat('en-US', opts).format(d);
}

export function timeAgo(input) {
  const d = input instanceof Date ? input : new Date(input);
  const diff = Math.max(0, Date.now() - d.getTime());
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days}d ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return formatDate(d, 'short');
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export function uid(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;
}

export function debounce(fn, wait = 200) {
  let t;
  return function debounced(...args) {
    clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), wait);
  };
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function sum(values, selector = (v) => v) {
  return (values || []).reduce((acc, v) => acc + (Number(selector(v)) || 0), 0);
}

export function round(value, digits = 0) {
  const f = 10 ** digits;
  return Math.round((Number(value) || 0) * f) / f;
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] || '')
    .join('')
    .toUpperCase();
}

export function avatarGradient(seed = '') {
  const palettes = [
    ['#3b82f6', '#1d4ed8'],
    ['#0ea5e9', '#2563eb'],
    ['#8b5cf6', '#4f46e5'],
    ['#10b981', '#0d9488'],
    ['#f59e0b', '#ea580c'],
    ['#ec4899', '#be185d'],
  ];
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  const pair = palettes[hash % palettes.length];
  return `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
}

export function qs(selector, root = document) {
  return root.querySelector(selector);
}

export function qsa(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

export function go(path) {
  const target = path.startsWith('#') ? path : `#/${path.replace(/^\/+/, '')}`;
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  } else {
    window.location.hash = target;
  }
}

export function downloadFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toCSV(rows) {
  return rows
    .map((row) => row.map((cell) => {
      const value = String(cell ?? '');
      return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
    }).join(','))
    .join('\r\n');
}

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function getCSSVar(name, fallback = '') {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback;
}

export function debounceRaf(fn) {
  let frame = null;
  return (...args) => {
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = null;
      fn(...args);
    });
  };
}

/** Minimal, safe markdown for AI messages. Escapes HTML first. */
export function markdownLite(text = '') {
  const lines = escapeHtml(text).split('\n');
  const out = [];
  let listOpen = false;

  const inline = (line) => line
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g, '$1<em>$2</em>');

  for (const raw of lines) {
    const line = raw.trim();
    const isBullet = /^[-•]\s+/.test(line);
    const isNumbered = /^\d+\.\s+/.test(line);

    if (isBullet || isNumbered) {
      if (!listOpen) {
        out.push(isBullet ? '<ul>' : '<ol>');
        listOpen = isBullet ? 'ul' : 'ol';
      }
      const content = line.replace(/^[-•]\s+/, '').replace(/^\d+\.\s+/, '');
      out.push(`<li>${inline(content)}</li>`);
    } else {
      if (listOpen) {
        out.push(`</${listOpen}>`);
        listOpen = false;
      }
      if (line) out.push(`<p>${inline(line)}</p>`);
    }
  }
  if (listOpen) out.push(`</${listOpen}>`);
  return out.join('');
}

export function escapeRegExp(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function highlight(text, query) {
  const safe = escapeHtml(text);
  if (!query) return safe;
  try {
    const re = new RegExp(`(${escapeRegExp(query)})`, 'ig');
    return safe.replace(re, '<mark>$1</mark>');
  } catch {
    return safe;
  }
}

export function isOnline() {
  return navigator.onLine !== false;
}

export function truncate(text = '', length = 80) {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

export function unique(values) {
  return [...new Set(values)];
}

export function monthKey(date) {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
