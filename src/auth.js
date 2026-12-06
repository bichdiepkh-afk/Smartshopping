'use strict';

const crypto = require('crypto');
const { promisify } = require('util');
const { nowIso } = require('./util');

const scrypt = promisify(crypto.scrypt);

const SCRYPT_N = 16384;
const SCRYPT_r = 8;
const SCRYPT_p = 1;
const KEY_LEN = 64;
const SESSION_COOKIE = 'ss_session';

async function hashPassword(plain) {
  const salt = crypto.randomBytes(16).toString('hex');
  const key = await scrypt(plain, salt, KEY_LEN, { N: SCRYPT_N, r: SCRYPT_r, p: SCRYPT_p });
  return `scrypt$${SCRYPT_N}$${SCRYPT_r}$${SCRYPT_p}$${salt}$${key.toString('hex')}`;
}

async function verifyPassword(plain, stored) {
  try {
    const parts = String(stored).split('$');
    if (parts.length !== 6 || parts[0] !== 'scrypt') return false;
    const [, n, r, p, salt, hash] = parts;
    const key = await scrypt(plain, salt, KEY_LEN, { N: Number(n), r: Number(r), p: Number(p) });
    const expected = Buffer.from(hash, 'hex');
    if (expected.length !== key.length) return false;
    return crypto.timingSafeEqual(expected, key);
  } catch {
    return false;
  }
}

function sha256(value) {
  return crypto.createHash('sha256').update(value).digest('hex');
}

function createSession(db, userId, { hours = 24 * 30, userAgent = '' } = {}) {
  const token = crypto.randomBytes(32).toString('base64url');
  const id = sha256(token);
  const created = new Date();
  const expires = new Date(created.getTime() + hours * 3600 * 1000);
  db.prepare(
    `INSERT INTO sessions (id, user_id, created_at, last_seen_at, expires_at, user_agent)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, userId, created.toISOString(), created.toISOString(), expires.toISOString(), String(userAgent).slice(0, 300));
  return { token, expiresAt: expires.toISOString(), id };
}

function deleteSession(db, token) {
  if (!token) return;
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sha256(token));
}

function findSession(db, token) {
  if (!token || typeof token !== 'string' || token.length > 200) return null;
  const row = db.prepare(
    `SELECT s.id AS session_id, s.expires_at, u.id, u.email, u.name, u.is_demo, u.created_at
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ?`
  ).get(sha256(token));
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(row.session_id);
    return null;
  }
  // Refresh last_seen at most once per hour to avoid write amplification.
  const now = nowIso();
  db.prepare(
    `UPDATE sessions SET last_seen_at = ? WHERE id = ? AND last_seen_at < ?`
  ).run(now, row.session_id, new Date(Date.now() - 3600 * 1000).toISOString());
  return {
    id: Number(row.id),
    email: row.email,
    name: row.name,
    isDemo: Number(row.is_demo) === 1,
    createdAt: row.created_at,
  };
}

function cleanupSessions(db) {
  const result = db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso());
  return Number(result.changes || 0);
}

function cleanupDemoUsers(db) {
  const cutoff = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const result = db.prepare(
    `DELETE FROM users WHERE is_demo = 1 AND created_at < ?`
  ).run(cutoff);
  return Number(result.changes || 0);
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  for (const part of String(header).split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const key = part.slice(0, index).trim();
    const value = part.slice(index + 1).trim();
    if (!key) continue;
    try { out[key] = decodeURIComponent(value); } catch { out[key] = value; }
  }
  return out;
}

function sessionCookie(token, { maxAgeSeconds, secure }) {
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}`,
  ];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

function clearCookie({ secure }) {
  return sessionCookie('', { maxAgeSeconds: 0, secure });
}

/** Simple in-memory fixed-window limiter. Suitable for a single instance. */
class RateLimiter {
  constructor() {
    this.buckets = new Map();
    this.lastSweep = Date.now();
  }

  hit(key, limit, windowMs) {
    const now = Date.now();
    if (now - this.lastSweep > 60_000) {
      for (const [k, bucket] of this.buckets) {
        if (bucket.reset <= now) this.buckets.delete(k);
      }
      this.lastSweep = now;
    }
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.reset <= now) {
      bucket = { count: 0, reset: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;
    return {
      allowed: bucket.count <= limit,
      remaining: Math.max(0, limit - bucket.count),
      retryAfter: Math.ceil((bucket.reset - now) / 1000),
    };
  }
}

module.exports = {
  SESSION_COOKIE,
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  findSession,
  cleanupSessions,
  cleanupDemoUsers,
  parseCookies,
  sessionCookie,
  clearCookie,
  RateLimiter,
  sha256,
};
