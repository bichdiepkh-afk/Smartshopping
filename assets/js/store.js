/* ============================================================
   STORE — one persisted state, tiny pub/sub, no framework.
   ============================================================ */
import { createSeed } from './seed.js';
import { CURRENCY_CODES } from './money.js';

const KEY = 'smartshopping.v1';

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepMerge(base, patch) {
  if (!isPlainObject(patch)) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [key, value] of Object.entries(patch)) {
    if (isPlainObject(value) && isPlainObject(out[key])) out[key] = deepMerge(out[key], value);
    else out[key] = value;
  }
  return out;
}

function load() {
  const seed = createSeed();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return seed;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== 'object') return seed;
    const merged = deepMerge(seed, saved);
    if (!merged.settings || !merged.lists || !merged.transactions) return seed;
    if (!CURRENCY_CODES.includes(merged.settings.currency)) merged.settings.currency = 'VND';
    return merged;
  } catch {
    return seed;
  }
}

export const state = load();

const listeners = new Set();

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage may be full or blocked */
  }
}

export function emit(detail = {}) {
  persist();
  for (const fn of listeners) {
    try {
      fn(detail);
    } catch (error) {
      console.error('[store listener]', error);
    }
  }
}

export function update(mutator, detail = {}) {
  const result = mutator(state);
  emit(detail);
  return result;
}

export function setSettings(patch, detail = {}) {
  return update((s) => {
    Object.assign(s.settings, patch);
  }, { type: 'settings', ...detail });
}

export function resetState() {
  const fresh = createSeed();
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, fresh);
  emit({ type: 'reset' });
}

export function exportState() {
  return JSON.stringify(
    {
      app: 'smart-shopping',
      version: 1,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}

export function importState(raw) {
  const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  const incoming = parsed && parsed.app === 'smart-shopping' ? parsed.state : parsed;
  if (!incoming || typeof incoming !== 'object' || !incoming.settings || !Array.isArray(incoming.transactions)) {
    throw new Error('invalid_backup');
  }
  const merged = deepMerge(createSeed(), incoming);
  for (const key of Object.keys(state)) delete state[key];
  Object.assign(state, merged);
  emit({ type: 'import' });
}

/** Fetch live rates from our server proxy. */
export async function refreshRates({ force = false } = {}) {
  const now = Date.now();
  const lastAttempt = state.ratesMeta && state.ratesMeta.lastAttemptAt
    ? new Date(state.ratesMeta.lastAttemptAt).getTime()
    : 0;
  if (!force && now - lastAttempt < 60 * 1000 && state.rates.updatedAt) {
    return { ok: true, skipped: true };
  }
  update((s) => {
    s.ratesMeta = { ...(s.ratesMeta || {}), lastAttemptAt: new Date().toISOString() };
  });
  try {
    const res = await fetch('/api/rates', { headers: { accept: 'application/json' } });
    const data = await res.json().catch(() => null);
    if (!res.ok || !data || !data.rates) {
      throw new Error((data && data.message) || `HTTP ${res.status}`);
    }
    update((s) => {
      s.rates = {
        base: 'USD',
        rates: { ...s.rates.rates, ...data.rates },
        updatedAt: data.updatedAt || new Date().toISOString(),
        fetchedAt: data.fetchedAt || new Date().toISOString(),
        source: data.source || 'live API',
      };
      s.ratesMeta = {
        lastAttemptAt: new Date().toISOString(),
        lastError: data.stale ? data.warning || 'stale' : null,
      };
    }, { type: 'rates' });
    return { ok: true, data };
  } catch (error) {
    update((s) => {
      s.ratesMeta = {
        lastAttemptAt: new Date().toISOString(),
        lastError: String(error.message || error),
      };
    }, { type: 'rates-error' });
    return { ok: false, error };
  }
}

export function nextId(prefix) {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${rand}`;
}
