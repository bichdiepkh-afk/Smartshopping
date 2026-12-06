'use strict';

class ApiError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = status < 500;
  }
}

function nowIso() {
  return new Date().toISOString();
}

function todayDate() {
  return new Date().toISOString().slice(0, 10);
}

function currentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function isMonth(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

function isDate(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value);
}

function monthRange(month) {
  const [year, mon] = month.split('-').map(Number);
  const start = `${month}-01`;
  const next = new Date(Date.UTC(year, mon, 1));
  const end = next.toISOString().slice(0, 10);
  return { start, end };
}

function str(value, field, { min = 0, max = 200, required = true, trim = true } = {}) {
  if (value === undefined || value === null) {
    if (required) throw new ApiError(400, 'VALIDATION', `${field} is required`, { field });
    return null;
  }
  if (typeof value !== 'string') {
    throw new ApiError(400, 'VALIDATION', `${field} must be text`, { field });
  }
  const out = trim ? value.trim() : value;
  if (required && out.length < Math.max(1, min)) {
    throw new ApiError(400, 'VALIDATION', `${field} is required`, { field });
  }
  if (!required && out.length === 0) return '';
  if (out.length < min) throw new ApiError(400, 'VALIDATION', `${field} must be at least ${min} characters`, { field });
  if (out.length > max) throw new ApiError(400, 'VALIDATION', `${field} must be at most ${max} characters`, { field });
  return out;
}

function int(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER, required = true, fallback = 0 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, 'VALIDATION', `${field} is required`, { field });
    return fallback;
  }
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n)) {
    throw new ApiError(400, 'VALIDATION', `${field} must be a whole number`, { field });
  }
  if (n < min || n > max) {
    throw new ApiError(400, 'VALIDATION', `${field} must be between ${min} and ${max}`, { field });
  }
  return n;
}

function num(value, field, { min = 0, max = 1e12, required = true, fallback = 0 } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw new ApiError(400, 'VALIDATION', `${field} is required`, { field });
    return fallback;
  }
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) throw new ApiError(400, 'VALIDATION', `${field} must be a number`, { field });
  if (n < min || n > max) throw new ApiError(400, 'VALIDATION', `${field} must be between ${min} and ${max}`, { field });
  return n;
}

function bool(value, field, fallback = false) {
  if (value === undefined || value === null) return fallback;
  if (typeof value === 'boolean') return value;
  if (value === 1 || value === '1' || value === 'true') return true;
  if (value === 0 || value === '0' || value === 'false') return false;
  throw new ApiError(400, 'VALIDATION', `${field} must be true or false`, { field });
}

function oneOf(value, field, allowed, fallback) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback;
    throw new ApiError(400, 'VALIDATION', `${field} is required`, { field });
  }
  if (!allowed.includes(value)) {
    throw new ApiError(400, 'VALIDATION', `${field} must be one of: ${allowed.join(', ')}`, { field });
  }
  return value;
}

function email(value) {
  const out = str(value, 'email', { max: 254 }).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(out)) {
    throw new ApiError(400, 'VALIDATION', 'Enter a valid email address', { field: 'email' });
  }
  return out;
}

function password(value, field = 'password') {
  if (typeof value !== 'string' || value.length < 8) {
    throw new ApiError(400, 'VALIDATION', 'Password must be at least 8 characters', { field });
  }
  if (value.length > 200) {
    throw new ApiError(400, 'VALIDATION', 'Password is too long', { field });
  }
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    throw new ApiError(400, 'VALIDATION', 'Password must contain letters and numbers', { field });
  }
  return value;
}

function color(value, field = 'color', fallback = '#2563eb') {
  if (value === undefined || value === null || value === '') return fallback;
  if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) {
    throw new ApiError(400, 'VALIDATION', `${field} must be a hex color`, { field });
  }
  return value.toLowerCase();
}

function clamp(n, min, max) {
  return Math.min(max, Math.max(min, n));
}

function round2(n) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function safeJsonParse(text, fallback = null) {
  try {
    return JSON.parse(text);
  } catch {
    return fallback;
  }
}

module.exports = {
  ApiError,
  nowIso,
  todayDate,
  currentMonth,
  isMonth,
  isDate,
  monthRange,
  str,
  int,
  num,
  bool,
  oneOf,
  email,
  password,
  color,
  clamp,
  round2,
  safeJsonParse,
};
