'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { nowIso, todayDate } = require('./util');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  is_demo       INTEGER NOT NULL DEFAULT 0 CHECK (is_demo IN (0,1)),
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  user_agent   TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS settings (
  user_id        INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  language       TEXT NOT NULL DEFAULT 'en',
  currency       TEXT NOT NULL DEFAULT 'USD',
  exchange_rate  REAL NOT NULL DEFAULT 1,
  regional_format TEXT NOT NULL DEFAULT 'en-US',
  theme          TEXT NOT NULL DEFAULT 'light',
  density        TEXT NOT NULL DEFAULT 'comfortable',
  ai_tone        TEXT NOT NULL DEFAULT 'friendly',
  ai_detail      TEXT NOT NULL DEFAULT 'balanced',
  ai_share_data  INTEGER NOT NULL DEFAULT 1,
  ai_language    TEXT NOT NULL DEFAULT 'auto',
  budget_alerts  INTEGER NOT NULL DEFAULT 1,
  updated_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS lists (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  icon        TEXT NOT NULL DEFAULT 'cart',
  color       TEXT NOT NULL DEFAULT '#2563eb',
  budget_cents INTEGER NOT NULL DEFAULT 0 CHECK (budget_cents >= 0),
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','completed','archived')),
  note        TEXT NOT NULL DEFAULT '',
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_lists_user_status ON lists(user_id, status);

CREATE TABLE IF NOT EXISTS items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  list_id     INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL DEFAULT 'Other',
  qty         REAL NOT NULL DEFAULT 1 CHECK (qty > 0),
  unit        TEXT NOT NULL DEFAULT 'pcs',
  price_cents INTEGER NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  store       TEXT NOT NULL DEFAULT '',
  note        TEXT NOT NULL DEFAULT '',
  priority    TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high')),
  checked     INTEGER NOT NULL DEFAULT 0 CHECK (checked IN (0,1)),
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_items_list ON items(list_id);
CREATE INDEX IF NOT EXISTS idx_items_user ON items(user_id);

CREATE TABLE IF NOT EXISTS categories (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id             INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  icon                TEXT NOT NULL DEFAULT 'tag',
  color               TEXT NOT NULL DEFAULT '#2563eb',
  monthly_limit_cents INTEGER NOT NULL DEFAULT 0 CHECK (monthly_limit_cents >= 0),
  created_at          TEXT NOT NULL,
  UNIQUE(user_id, name)
);
CREATE INDEX IF NOT EXISTS idx_categories_user ON categories(user_id);

CREATE TABLE IF NOT EXISTS purchases (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id       INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_id       INTEGER REFERENCES lists(id) ON DELETE SET NULL,
  list_name     TEXT NOT NULL,
  store         TEXT NOT NULL DEFAULT '',
  currency      TEXT NOT NULL DEFAULT 'USD',
  exchange_rate REAL NOT NULL DEFAULT 1,
  total_cents   INTEGER NOT NULL DEFAULT 0 CHECK (total_cents >= 0),
  item_count    INTEGER NOT NULL DEFAULT 0 CHECK (item_count >= 0),
  note          TEXT NOT NULL DEFAULT '',
  purchased_at  TEXT NOT NULL,
  created_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_purchases_user_date ON purchases(user_id, purchased_at);

CREATE TABLE IF NOT EXISTS purchase_items (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  purchase_id INTEGER NOT NULL REFERENCES purchases(id) ON DELETE CASCADE,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,
  category    TEXT NOT NULL,
  qty         REAL NOT NULL,
  unit        TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  store       TEXT NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS idx_purchase_items_purchase ON purchase_items(purchase_id);

CREATE TABLE IF NOT EXISTS expenses (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purchase_id INTEGER REFERENCES purchases(id) ON DELETE CASCADE,
  category    TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents >= 0),
  note        TEXT NOT NULL DEFAULT '',
  spent_at    TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_expenses_user_date ON expenses(user_id, spent_at);

CREATE TABLE IF NOT EXISTS products (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  category   TEXT NOT NULL DEFAULT 'Other',
  unit       TEXT NOT NULL DEFAULT 'pcs',
  note       TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  UNIQUE(user_id, name)
);
CREATE INDEX IF NOT EXISTS idx_products_user ON products(user_id);

CREATE TABLE IF NOT EXISTS quotes (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store      TEXT NOT NULL,
  price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
  updated_at TEXT NOT NULL,
  UNIQUE(product_id, store)
);
CREATE INDEX IF NOT EXISTS idx_quotes_product ON quotes(product_id);

CREATE TABLE IF NOT EXISTS ai_messages (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role       TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content    TEXT NOT NULL,
  provider   TEXT NOT NULL DEFAULT 'local',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ai_messages_user ON ai_messages(user_id, id);
`;

function openDatabase(filePath) {
  try {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    const db = new DatabaseSync(filePath);
    db.exec('PRAGMA journal_mode = WAL;');
    db.exec('PRAGMA foreign_keys = ON;');
    db.exec('PRAGMA busy_timeout = 5000;');
    db.exec('PRAGMA synchronous = NORMAL;');
    db.exec(SCHEMA);
    return db;
  } catch (error) {
    const wrapped = new Error(`Unable to open database at ${filePath}: ${error.message}`);
    wrapped.cause = error;
    wrapped.code = 'DB_OPEN_FAILED';
    throw wrapped;
  }
}

function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try { db.exec('ROLLBACK'); } catch { /* already rolled back */ }
    throw error;
  }
}

const DEFAULT_CATEGORIES = [
  { name: 'Groceries', icon: 'basket', color: '#16a34a', limit: 60000 },
  { name: 'Household', icon: 'home', color: '#2563eb', limit: 20000 },
  { name: 'Personal', icon: 'sparkles', color: '#8b5cf6', limit: 15000 },
  { name: 'Health', icon: 'heart', color: '#f472b6', limit: 10000 },
  { name: 'Other', icon: 'tag', color: '#f59e0b', limit: 10000 },
];

function createDefaults(db, userId) {
  const ts = nowIso();
  db.prepare(
    `INSERT INTO settings (user_id, updated_at) VALUES (?, ?)`
  ).run(userId, ts);
  const insert = db.prepare(
    `INSERT INTO categories (user_id, name, icon, color, monthly_limit_cents, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  for (const category of DEFAULT_CATEGORIES) {
    insert.run(userId, category.name, category.icon, category.color, category.limit, ts);
  }
}

function shiftMonth(month, delta) {
  const [year, mon] = month.split('-').map(Number);
  const d = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return d.toISOString().slice(0, 7);
}

function seedDemoData(db, userId) {
  const ts = nowIso();
  const today = new Date();
  const month = today.toISOString().slice(0, 7);
  const lastMonth = shiftMonth(month, -1);
  const day = (monthValue, dayOfMonth) => `${monthValue}-${String(dayOfMonth).padStart(2, '0')}`;

  const lists = [
    {
      name: 'Weekly groceries', icon: 'basket', color: '#16a34a', budget: 12000,
      note: 'Family restock for the week',
      items: [
        { name: 'Whole milk 1L', category: 'Groceries', qty: 2, unit: 'l', price: 289, store: 'FreshMart', checked: 1 },
        { name: 'Sourdough bread', category: 'Groceries', qty: 1, unit: 'pcs', price: 450, store: 'FreshMart', checked: 1 },
        { name: 'Free-range eggs (12)', category: 'Groceries', qty: 1, unit: 'box', price: 520, store: 'FreshMart', checked: 1 },
        { name: 'Bananas 1kg', category: 'Groceries', qty: 1, unit: 'kg', price: 210, store: 'GreenGrocer', checked: 0, priority: 'high' },
        { name: 'Olive oil 500ml', category: 'Groceries', qty: 1, unit: 'bottle', price: 780, store: 'GreenGrocer', checked: 0 },
      ],
    },
    {
      name: 'Home office refresh', icon: 'laptop', color: '#2563eb', budget: 25000,
      note: 'Desk setup for the new quarter',
      items: [
        { name: 'USB-C dock', category: 'Household', qty: 1, unit: 'pcs', price: 6900, store: 'TechHub', checked: 0, priority: 'high' },
        { name: 'Desk lamp', category: 'Household', qty: 1, unit: 'pcs', price: 3200, store: 'BrightStore', checked: 0 },
        { name: 'Monitor stand', category: 'Household', qty: 1, unit: 'pcs', price: 2400, store: 'TechHub', checked: 0 },
      ],
    },
    {
      name: 'Weekend pharmacy run', icon: 'heart', color: '#f472b6', budget: 5000,
      note: '',
      items: [
        { name: 'Vitamin D3', category: 'Health', qty: 1, unit: 'bottle', price: 1250, store: 'CarePlus', checked: 1 },
        { name: 'Pain relief 20ct', category: 'Health', qty: 1, unit: 'box', price: 680, store: 'CarePlus', checked: 1 },
      ],
    },
  ];

  const listIds = [];
  const insertList = db.prepare(
    `INSERT INTO lists (user_id, name, icon, color, budget_cents, status, note, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?)`
  );
  const insertItem = db.prepare(
    `INSERT INTO items (list_id, user_id, name, category, qty, unit, price_cents, store, note, priority, checked, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, ?, ?, ?)`
  );
  for (const list of lists) {
    const info = insertList.run(userId, list.name, list.icon, list.color, list.budget, list.note, ts, ts);
    const listId = Number(info.lastInsertRowid);
    listIds.push(listId);
    for (const item of list.items) {
      insertItem.run(
        listId, userId, item.name, item.category, item.qty, item.unit,
        item.price, item.store, item.priority || 'normal', item.checked, ts, ts
      );
    }
  }

  const purchaseSpecs = [
    {
      listIndex: 0, listName: 'Weekly groceries', store: 'FreshMart',
      date: day(month, Math.max(1, today.getUTCDate() - 6)),
      items: [
        { name: 'Whole milk 1L', category: 'Groceries', qty: 2, unit: 'l', price: 289 },
        { name: 'Sourdough bread', category: 'Groceries', qty: 1, unit: 'pcs', price: 450 },
        { name: 'Free-range eggs (12)', category: 'Groceries', qty: 1, unit: 'box', price: 520 },
      ],
    },
    {
      listIndex: null, listName: 'Corner store top-up', store: 'CornerMart',
      date: day(month, Math.max(1, today.getUTCDate() - 2)),
      items: [
        { name: 'Dish soap', category: 'Household', qty: 1, unit: 'bottle', price: 640 },
        { name: 'Paper towels', category: 'Household', qty: 2, unit: 'pack', price: 310 },
        { name: 'Chocolate bar', category: 'Other', qty: 3, unit: 'pcs', price: 180 },
      ],
    },
    {
      listIndex: null, listName: 'October pantry haul', store: 'BulkBuy',
      date: day(lastMonth, 18),
      items: [
        { name: 'Rice 5kg', category: 'Groceries', qty: 1, unit: 'kg', price: 1400 },
        { name: 'Pasta 6-pack', category: 'Groceries', qty: 1, unit: 'pack', price: 890 },
        { name: 'Laundry detergent', category: 'Household', qty: 1, unit: 'bottle', price: 1150 },
        { name: 'Shampoo', category: 'Personal', qty: 1, unit: 'bottle', price: 720 },
      ],
    },
    {
      listIndex: null, listName: 'Fitness & wellness', store: 'CarePlus',
      date: day(lastMonth, 7),
      items: [
        { name: 'Vitamin D3', category: 'Health', qty: 1, unit: 'bottle', price: 1250 },
        { name: 'Resistance bands', category: 'Health', qty: 1, unit: 'pcs', price: 1890 },
        { name: 'Protein bars', category: 'Groceries', qty: 4, unit: 'pcs', price: 240 },
      ],
    },
  ];

  const insertPurchase = db.prepare(
    `INSERT INTO purchases (user_id, list_id, list_name, store, currency, exchange_rate, total_cents, item_count, note, purchased_at, created_at)
     VALUES (?, ?, ?, ?, 'USD', 1, ?, ?, '', ?, ?)`
  );
  const insertPurchaseItem = db.prepare(
    `INSERT INTO purchase_items (purchase_id, user_id, name, category, qty, unit, price_cents, store)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const insertExpense = db.prepare(
    `INSERT INTO expenses (user_id, purchase_id, category, amount_cents, note, spent_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );

  for (const spec of purchaseSpecs) {
    const total = spec.items.reduce((sum, item) => sum + Math.round(item.qty * item.price), 0);
    const count = spec.items.length;
    const info = insertPurchase.run(
      userId, spec.listIndex === null ? null : listIds[spec.listIndex],
      spec.listName, spec.store, total, count, spec.date, ts
    );
    const purchaseId = Number(info.lastInsertRowid);
    const byCategory = new Map();
    for (const item of spec.items) {
      const line = Math.round(item.qty * item.price);
      insertPurchaseItem.run(purchaseId, userId, item.name, item.category, item.qty, item.unit, item.price, spec.store);
      byCategory.set(item.category, (byCategory.get(item.category) || 0) + line);
    }
    for (const [category, amount] of byCategory) {
      insertExpense.run(userId, purchaseId, category, amount, `Purchase: ${spec.listName}`, spec.date, ts);
    }
  }

  const products = [
    {
      name: 'Wireless earbuds', category: 'Household', unit: 'pcs',
      quotes: [
        { store: 'TechHub', price: 4990 },
        { store: 'AudioWorld', price: 4590 },
        { store: 'MegaMart', price: 5290 },
      ],
    },
    {
      name: 'Coffee beans 1kg', category: 'Groceries', unit: 'kg',
      quotes: [
        { store: 'RoastHouse', price: 1850 },
        { store: 'FreshMart', price: 2190 },
        { store: 'BulkBuy', price: 1690 },
      ],
    },
    {
      name: 'Laundry detergent 2L', category: 'Household', unit: 'bottle',
      quotes: [
        { store: 'BulkBuy', price: 1150 },
        { store: 'FreshMart', price: 1290 },
        { store: 'CornerMart', price: 1390 },
      ],
    },
    {
      name: 'Olive oil 500ml', category: 'Groceries', unit: 'bottle',
      quotes: [
        { store: 'GreenGrocer', price: 780 },
        { store: 'FreshMart', price: 860 },
      ],
    },
    {
      name: 'Running shoes', category: 'Personal', unit: 'pcs',
      quotes: [
        { store: 'SportZone', price: 8900 },
        { store: 'MegaMart', price: 7900 },
        { store: 'OnlineDeal', price: 7200 },
      ],
    },
  ];

  const insertProduct = db.prepare(
    `INSERT INTO products (user_id, name, category, unit, note, created_at) VALUES (?, ?, ?, ?, '', ?)`
  );
  const insertQuote = db.prepare(
    `INSERT INTO quotes (product_id, user_id, store, price_cents, updated_at) VALUES (?, ?, ?, ?, ?)`
  );
  for (const product of products) {
    const info = insertProduct.run(userId, product.name, product.category, product.unit, ts);
    const productId = Number(info.lastInsertRowid);
    for (const quote of product.quotes) {
      insertQuote.run(productId, userId, quote.store, quote.price, ts);
    }
  }

  return { listIds };
}

function dbHealth(db, dbPath) {
  const result = db.prepare('SELECT COUNT(*) AS users FROM users').get();
  let size = 0;
  try { size = fs.statSync(dbPath).size; } catch { size = 0; }
  return {
    ok: true,
    users: Number(result.users),
    sizeBytes: size,
    foreignKeys: db.prepare('PRAGMA foreign_keys').get(),
  };
}

module.exports = {
  openDatabase,
  transaction,
  createDefaults,
  seedDemoData,
  dbHealth,
  shiftMonth,
  DEFAULT_CATEGORIES,
};
