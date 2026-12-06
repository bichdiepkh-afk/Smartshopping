'use strict';

const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(ROOT, 'data');
const DB_PATH = process.env.DATABASE_PATH
  ? path.resolve(process.env.DATABASE_PATH)
  : path.join(DATA_DIR, 'smartshopping.db');

const isProduction = process.env.NODE_ENV === 'production';

module.exports = {
  ROOT,
  DATA_DIR,
  DB_PATH,
  PORT: Number(process.env.PORT || 4173),
  HOST: process.env.HOST || '0.0.0.0',
  NODE_ENV: process.env.NODE_ENV || 'development',
  isProduction,
  SESSION_DAYS: Number(process.env.SESSION_DAYS || 30),
  DEMO_SESSION_HOURS: Number(process.env.DEMO_SESSION_HOURS || 24),
  COOKIE_SECURE: process.env.COOKIE_SECURE === '1',
  RATE_LIMIT_DISABLED: process.env.RATE_LIMIT_DISABLED === '1',
  AI: {
    apiKey: process.env.AI_API_KEY || process.env.OPENAI_API_KEY || '',
    baseUrl: (process.env.AI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, ''),
    model: process.env.AI_MODEL || 'gpt-4o-mini',
    timeoutMs: Number(process.env.AI_TIMEOUT_MS || 25000),
  },
  // Baseline FX snapshot (units per 1 USD). These are not live rates; users can
  // override the rate for their display currency in Settings.
  RATES: Object.freeze({
    USD: 1,
    EUR: 0.92,
    GBP: 0.79,
    VND: 25400,
    JPY: 157,
    KRW: 1380,
    CNY: 7.25,
    INR: 83.5,
    AUD: 1.52,
    CAD: 1.37,
    SGD: 1.35,
    THB: 36.5,
  }),
  RATES_UPDATED_AT: '2026-11-01',
  CURRENCIES: ['USD', 'EUR', 'GBP', 'VND', 'JPY', 'KRW', 'CNY', 'INR', 'AUD', 'CAD', 'SGD', 'THB'],
  LANGUAGES: ['en', 'vi'],
  REGIONAL_FORMATS: ['en-US', 'en-GB', 'vi-VN', 'de-DE', 'ja-JP', 'fr-FR'],
  THEMES: ['light', 'dark', 'system'],
  DENSITIES: ['comfortable', 'compact'],
  AI_TONES: ['friendly', 'professional', 'concise'],
  AI_DETAILS: ['brief', 'balanced', 'detailed'],
  AI_LANGUAGES: ['auto', 'en', 'vi'],
  LIST_STATUSES: ['active', 'completed', 'archived'],
  PRIORITIES: ['low', 'normal', 'high'],
  UNITS: ['pcs', 'kg', 'g', 'l', 'ml', 'pack', 'box', 'bottle'],
  MAX_LIST_ITEMS: 200,
  MAX_LISTS: 100,
  MAX_PRODUCTS: 200,
  MAX_QUOTES_PER_PRODUCT: 20,
  MAX_AI_MESSAGES: 200,
  BODY_LIMIT: 1_000_000,
};
