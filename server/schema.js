'use strict';

/**
 * Database schema for Smart Shopping.
 * All analytics numbers are derived from these tables — there are no
 * hard-coded aggregates in the UI or API.
 */
function createSchema(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id          INTEGER PRIMARY KEY,
      slug        TEXT NOT NULL UNIQUE,
      name        TEXT NOT NULL,
      color       TEXT NOT NULL,
      icon        TEXT NOT NULL,
      sort_order  INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS stores (
      id       INTEGER PRIMARY KEY,
      name     TEXT NOT NULL,
      city     TEXT,
      country  TEXT NOT NULL DEFAULT 'Việt Nam'
    );

    CREATE TABLE IF NOT EXISTS currencies (
      code      TEXT PRIMARY KEY,
      name      TEXT NOT NULL,
      symbol    TEXT NOT NULL,
      decimals  INTEGER NOT NULL DEFAULT 2
    );

    CREATE TABLE IF NOT EXISTS exchange_rates (
      id             INTEGER PRIMARY KEY,
      currency_code  TEXT NOT NULL REFERENCES currencies(code),
      month          TEXT NOT NULL,
      rate_to_vnd    REAL NOT NULL,
      as_of          TEXT NOT NULL,
      source         TEXT NOT NULL,
      UNIQUE (currency_code, month)
    );

    CREATE TABLE IF NOT EXISTS purchases (
      id               INTEGER PRIMARY KEY,
      code             TEXT NOT NULL UNIQUE,
      purchased_at     TEXT NOT NULL,
      store_id         INTEGER NOT NULL REFERENCES stores(id),
      category_id      INTEGER NOT NULL REFERENCES categories(id),
      currency_code    TEXT NOT NULL REFERENCES currencies(code),
      amount_original  REAL NOT NULL,
      fx_rate_to_vnd   REAL NOT NULL,
      fx_date          TEXT NOT NULL,
      amount_vnd       REAL NOT NULL,
      payment_method   TEXT NOT NULL,
      note             TEXT,
      status           TEXT NOT NULL DEFAULT 'completed'
    );

    CREATE TABLE IF NOT EXISTS purchase_items (
      id           INTEGER PRIMARY KEY,
      purchase_id  INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
      name         TEXT NOT NULL,
      qty          REAL NOT NULL,
      unit_price   REAL NOT NULL,
      line_total   REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS budgets (
      id           INTEGER PRIMARY KEY,
      category_id  INTEGER NOT NULL REFERENCES categories(id),
      month        TEXT NOT NULL,
      amount_vnd   REAL NOT NULL,
      UNIQUE (category_id, month)
    );

    CREATE INDEX IF NOT EXISTS idx_purchases_date
      ON purchases (purchased_at);
    CREATE INDEX IF NOT EXISTS idx_purchases_category
      ON purchases (category_id);
    CREATE INDEX IF NOT EXISTS idx_purchases_currency
      ON purchases (currency_code);
    CREATE INDEX IF NOT EXISTS idx_items_purchase
      ON purchase_items (purchase_id);
    CREATE INDEX IF NOT EXISTS idx_budgets_month
      ON budgets (month);
    CREATE INDEX IF NOT EXISTS idx_rates_currency
      ON exchange_rates (currency_code, month);
  `);
}

module.exports = { createSchema };
