/* ============================================================
   DATA — realistic seed data for the Smart Shopping demo
   All money values are stored in VND; formatting is handled
   by utils.formatCurrency (VND / USD preference).
   ============================================================ */

export const STORAGE_KEY = 'smartshopping.v1';
export const SCHEMA_VERSION = 1;

export const RETAILERS = [
  { name: 'Shopee', short: 'SP', color: '#ee4d2d', shipping: 0, delivery: '1–2 days' },
  { name: 'Lazada', short: 'LZ', color: '#1a2e8a', shipping: 0, delivery: '2–3 days' },
  { name: 'Tiki', short: 'TK', color: '#1a94ff', shipping: 25000, delivery: '1–2 days' },
  { name: 'CellphoneS', short: 'CPS', color: '#ef4444', shipping: 0, delivery: 'Same day' },
];

export const PRODUCT_CATEGORIES = ['Audio', 'Computers', 'Wearables', 'Fashion', 'Home', 'Accessories', 'Kitchen', 'Furniture'];
export const BUDGET_CATEGORIES = ['Groceries', 'Electronics', 'Home & Living', 'Fashion', 'Health & Beauty', 'Dining Out'];
export const LIST_CATEGORIES = ['Groceries', 'Household', 'Health', 'Electronics', 'Fashion', 'Home'];
export const PRIORITIES = ['low', 'normal', 'high'];

export const BUDGET_COLORS = ['#2563eb', '#38bdf8', '#16a34a', '#f59e0b', '#8b5cf6', '#f472b6'];

export function offersFor(price, index) {
  const rotations = [
    [1, 1.048, 1.021, 1.072],
    [1.032, 1, 1.018, 1.055],
    [1.026, 1.041, 1, 1.06],
    [1.018, 1.035, 1.012, 1],
  ];
  const multipliers = rotations[index % rotations.length];
  return RETAILERS.map((retailer, i) => ({
    retailer: retailer.name,
    short: retailer.short,
    color: retailer.color,
    price: Math.round((price * multipliers[i]) / 1000) * 1000,
    shipping: retailer.shipping,
    delivery: retailer.delivery,
    stock: i === 3 && index % 5 === 0 ? 0 : 4 + ((index * 7 + i * 3) % 30),
  }));
}

export function historyFor(price, index) {
  const factors = [1.19, 1.16, 1.17, 1.13, 1.11, 1.14, 1.09, 1.07, 1.1, 1.05, 1.03, 1];
  return factors.map((f, i) => {
    if (i === factors.length - 1) return price;
    const jitter = ((index + i) % 4) * 10000;
    return Math.round((price * f + jitter) / 1000) * 1000;
  });
}

const RAW_PRODUCTS = [
  {
    id: 'p-headphones', name: 'Sony WH-1000XM5', brand: 'Sony', category: 'Audio',
    price: 6490000, originalPrice: 7990000, rating: 4.8, reviews: 214, stock: 12,
    image: 'assets/img/products/headphones.svg', tag: 'Best seller',
    description: 'Industry-leading noise cancelling with 30-hour battery life and crystal-clear calls.',
    addedAt: '2026-09-12',
  },
  {
    id: 'p-laptop', name: 'MacBook Air M3 13"', brand: 'Apple', category: 'Computers',
    price: 27990000, originalPrice: 29990000, rating: 4.9, reviews: 96, stock: 5,
    image: 'assets/img/products/laptop.svg', tag: 'Top rated',
    description: 'Superlight laptop with the M3 chip, 18-hour battery and a stunning Liquid Retina display.',
    addedAt: '2026-10-02',
  },
  {
    id: 'p-watch', name: 'Apple Watch Series 9', brand: 'Apple', category: 'Wearables',
    price: 9290000, originalPrice: 9990000, rating: 4.7, reviews: 143, stock: 8,
    image: 'assets/img/products/watch.svg', tag: '',
    description: 'Advanced health sensors, double tap gesture and an always-on Retina display.',
    addedAt: '2026-09-28',
  },
  {
    id: 'p-sneakers', name: 'Nike Air Zoom Pegasus 41', brand: 'Nike', category: 'Fashion',
    price: 3290000, originalPrice: 3690000, rating: 4.6, reviews: 312, stock: 24,
    image: 'assets/img/products/sneakers.svg', tag: 'Deal',
    description: 'Responsive everyday running shoe with lightweight ZoomX foam and breathable mesh.',
    addedAt: '2026-08-19',
  },
  {
    id: 'p-coffee', name: "De'Longhi Magnifica S", brand: 'De’Longhi', category: 'Home',
    price: 8990000, originalPrice: 10990000, rating: 4.5, reviews: 87, stock: 3,
    image: 'assets/img/products/coffee.svg', tag: 'Low stock',
    description: 'Bean-to-cup espresso machine with an integrated grinder and automatic milk frother.',
    addedAt: '2026-07-11',
  },
  {
    id: 'p-backpack', name: 'Bellroy Classic Backpack', brand: 'Bellroy', category: 'Accessories',
    price: 2450000, originalPrice: 2450000, rating: 4.8, reviews: 76, stock: 17,
    image: 'assets/img/products/backpack.svg', tag: '',
    description: 'Clean, durable 20L daypack with a padded laptop sleeve and thoughtful organisation.',
    addedAt: '2026-09-04',
  },
  {
    id: 'p-lamp', name: 'Xiaomi Smart Desk Lamp', brand: 'Xiaomi', category: 'Home',
    price: 890000, originalPrice: 1190000, rating: 4.4, reviews: 208, stock: 31,
    image: 'assets/img/products/lamp.svg', tag: 'Deal',
    description: 'App-controlled LED desk lamp with adjustable warmth, brightness and a flicker-free panel.',
    addedAt: '2026-10-18',
  },
  {
    id: 'p-blender', name: 'NutriBullet Pro 900', brand: 'NutriBullet', category: 'Kitchen',
    price: 2190000, originalPrice: 2490000, rating: 4.6, reviews: 154, stock: 0,
    image: 'assets/img/products/blender.svg', tag: 'Out of stock',
    description: '900-watt personal blender for smoothies, sauces and quick everyday meal prep.',
    addedAt: '2026-06-22',
  },
  {
    id: 'p-chair', name: 'Ergonomic Office Chair', brand: 'Herman & Co.', category: 'Furniture',
    price: 4750000, originalPrice: 5490000, rating: 4.7, reviews: 61, stock: 6,
    image: 'assets/img/products/chair.svg', tag: '',
    description: 'Adjustable lumbar support, breathable mesh back and smooth-rolling casters.',
    addedAt: '2026-08-30',
  },
  {
    id: 'p-speaker', name: 'JBL Charge 5', brand: 'JBL', category: 'Audio',
    price: 3490000, originalPrice: 3990000, rating: 4.8, reviews: 421, stock: 15,
    image: 'assets/img/products/speaker.svg', tag: 'Popular',
    description: 'Portable waterproof speaker with bold JBL Pro Sound and 20 hours of playtime.',
    addedAt: '2026-07-25',
  },
  {
    id: 'p-sunglasses', name: 'Ray-Ban Aviator Classic', brand: 'Ray-Ban', category: 'Fashion',
    price: 4290000, originalPrice: 4290000, rating: 4.9, reviews: 89, stock: 9,
    image: 'assets/img/products/sunglasses.svg', tag: '',
    description: 'Timeless gold-frame aviators with crystal lenses and 100% UV protection.',
    addedAt: '2026-10-09',
  },
  {
    id: 'p-bottle', name: 'Hydro Flask 32oz', brand: 'Hydro Flask', category: 'Accessories',
    price: 1090000, originalPrice: 1290000, rating: 4.7, reviews: 267, stock: 40,
    image: 'assets/img/products/bottle.svg', tag: 'Eco pick',
    description: 'Double-wall vacuum insulated bottle that keeps drinks cold for 24 hours.',
    addedAt: '2026-09-16',
  },
];

const products = RAW_PRODUCTS.map((p, i) => ({
  ...p,
  offers: offersFor(p.price, i),
  priceHistory: historyFor(p.price, i),
}));

const list = [
  { id: 'l1', name: 'Organic whole milk', category: 'Groceries', qty: 2, unit: 'carton', price: 34000, checked: true, priority: 'high', note: '2% fat, 1L', productId: null },
  { id: 'l2', name: 'Free-range eggs', category: 'Groceries', qty: 1, unit: 'dozen', price: 52000, checked: true, priority: 'high', note: 'Large, brown', productId: null },
  { id: 'l3', name: 'Sourdough bread', category: 'Groceries', qty: 1, unit: 'loaf', price: 58000, checked: true, priority: 'normal', note: 'From the bakery', productId: null },
  { id: 'l4', name: 'Bananas', category: 'Groceries', qty: 1.2, unit: 'kg', price: 32000, checked: false, priority: 'normal', note: 'Slightly green', productId: null },
  { id: 'l5', name: 'Greek yogurt', category: 'Groceries', qty: 4, unit: 'cup', price: 18000, checked: false, priority: 'normal', note: 'Plain, no sugar', productId: null },
  { id: 'l6', name: 'Arabica coffee beans', category: 'Groceries', qty: 1, unit: '500g', price: 320000, checked: false, priority: 'high', note: 'Medium roast', productId: null },
  { id: 'l7', name: 'Extra virgin olive oil', category: 'Groceries', qty: 1, unit: '500ml', price: 215000, checked: false, priority: 'normal', note: 'Cold pressed', productId: null },
  { id: 'l8', name: 'Chicken breast', category: 'Groceries', qty: 1, unit: 'kg', price: 145000, checked: false, priority: 'high', note: 'Skinless', productId: null },
  { id: 'l9', name: 'Sparkling water', category: 'Groceries', qty: 6, unit: 'can', price: 12000, checked: false, priority: 'low', note: 'Lime flavour', productId: null },
  { id: 'l10', name: 'Dark chocolate 70%', category: 'Groceries', qty: 2, unit: 'bar', price: 68000, checked: false, priority: 'low', note: '', productId: null },
  { id: 'l11', name: 'USB-C braided cable', category: 'Electronics', qty: 1, unit: '2m', price: 189000, checked: false, priority: 'normal', note: '100W, for the laptop', productId: null },
  { id: 'l12', name: 'Dish soap refill', category: 'Household', qty: 1, unit: '750ml', price: 89000, checked: false, priority: 'low', note: 'Lemon', productId: null },
];

const budgetCategories = [
  { id: 'b1', name: 'Groceries', limit: 6500000, spent: 4120000, color: '#2563eb', icon: 'cart' },
  { id: 'b2', name: 'Electronics', limit: 9000000, spent: 6980000, color: '#38bdf8', icon: 'zap' },
  { id: 'b3', name: 'Home & Living', limit: 4000000, spent: 2640000, color: '#16a34a', icon: 'home' },
  { id: 'b4', name: 'Fashion', limit: 2500000, spent: 2460000, color: '#f59e0b', icon: 'shirt' },
  { id: 'b5', name: 'Health & Beauty', limit: 1800000, spent: 1120000, color: '#8b5cf6', icon: 'heart' },
  { id: 'b6', name: 'Dining Out', limit: 3200000, spent: 2100000, color: '#f472b6', icon: 'coffee' },
];

const budget = {
  total: 27000000,
  categories: budgetCategories,
};

const now = Date.now();
const day = 86400000;

const transactions = [
  { id: 't1', merchant: 'Whole Foods Market', category: 'Groceries', amount: 1245000, date: new Date(now - 1 * day).toISOString(), method: 'Visa •• 4821', icon: 'cart' },
  { id: 't2', merchant: 'Shopee', category: 'Electronics', amount: 6490000, date: new Date(now - 2 * day).toISOString(), method: 'Visa •• 4821', icon: 'tag' },
  { id: 't3', merchant: 'GrabFood', category: 'Dining Out', amount: 320000, date: new Date(now - 4 * day).toISOString(), method: 'Apple Pay', icon: 'utensils' },
  { id: 't4', merchant: 'Uniqlo', category: 'Fashion', amount: 2460000, date: new Date(now - 6 * day).toISOString(), method: 'Visa •• 4821', icon: 'shirt' },
  { id: 't5', merchant: 'Guardian', category: 'Health & Beauty', amount: 1120000, date: new Date(now - 8 * day).toISOString(), method: 'Cash', icon: 'heart' },
  { id: 't6', merchant: 'IKEA', category: 'Home & Living', amount: 2640000, date: new Date(now - 10 * day).toISOString(), method: 'Visa •• 4821', icon: 'home' },
];

const orders = [
  {
    id: 'SS-1048', date: new Date(now - 2 * day).toISOString(), retailer: 'Whole Foods Market', status: 'Delivered',
    payment: 'Visa •• 4821', delivery: 'Delivered Nov 20', savings: 185000,
    items: [
      { name: 'Organic whole milk', qty: 2, price: 34000 },
      { name: 'Free-range eggs', qty: 1, price: 52000 },
      { name: 'Sourdough bread', qty: 2, price: 58000 },
      { name: 'Bananas', qty: 1, price: 32000 },
      { name: 'Greek yogurt', qty: 4, price: 18000 },
      { name: 'Extra virgin olive oil', qty: 1, price: 215000 },
      { name: 'Sparkling water', qty: 6, price: 12000 },
      { name: 'Atlantic salmon', qty: 1, price: 205000 },
    ],
  },
  {
    id: 'SS-1047', date: new Date(now - 4 * day).toISOString(), retailer: 'Shopee', status: 'Delivered',
    payment: 'Visa •• 4821', delivery: 'Delivered Nov 19', savings: 1500000,
    items: [{ name: 'Sony WH-1000XM5', qty: 1, price: 6490000 }],
  },
  {
    id: 'SS-1046', date: new Date(now - 8 * day).toISOString(), retailer: 'Lazada', status: 'In transit',
    payment: 'Apple Pay', delivery: 'Arriving in 2 days', savings: 340000,
    items: [
      { name: 'Xiaomi Smart Desk Lamp', qty: 1, price: 890000 },
      { name: 'Hydro Flask 32oz', qty: 1, price: 1090000 },
      { name: 'USB-C braided cable', qty: 1, price: 189000 },
    ],
  },
  {
    id: 'SS-1045', date: new Date(now - 13 * day).toISOString(), retailer: 'Tiki', status: 'Delivered',
    payment: 'Visa •• 4821', delivery: 'Delivered Nov 10', savings: 120000,
    items: [
      { name: 'Anker 20,000mAh power bank', qty: 1, price: 890000 },
      { name: 'USB-C hub 7-in-1', qty: 1, price: 450000 },
    ],
  },
  {
    id: 'SS-1044', date: new Date(now - 20 * day).toISOString(), retailer: 'Shopee', status: 'Cancelled',
    payment: 'Visa •• 4821', delivery: 'Refunded Nov 04', savings: 0,
    items: [
      { name: 'Smart desk lamp', qty: 1, price: 890000 },
      { name: 'Insulated bottle', qty: 1, price: 1090000 },
    ],
  },
  {
    id: 'SS-1043', date: new Date(now - 25 * day).toISOString(), retailer: 'Uniqlo', status: 'Delivered',
    payment: 'Visa •• 4821', delivery: 'Delivered Oct 29', savings: 210000,
    items: [
      { name: 'Oversized cotton shirt', qty: 2, price: 690000 },
      { name: 'Smart ankle chinos', qty: 1, price: 890000 },
      { name: 'Colour socks (3-pack)', qty: 1, price: 189000 },
    ],
  },
  {
    id: 'SS-1042', date: new Date(now - 32 * day).toISOString(), retailer: 'Guardian', status: 'Delivered',
    payment: 'Cash', delivery: 'Picked up Oct 22', savings: 65000,
    items: [
      { name: 'Daily moisturiser', qty: 1, price: 420000 },
      { name: 'Sunscreen SPF50+', qty: 2, price: 260000 },
      { name: 'Vitamin C serum', qty: 1, price: 180000 },
    ],
  },
  {
    id: 'SS-1041', date: new Date(now - 38 * day).toISOString(), retailer: 'Co.opmart', status: 'Delivered',
    payment: 'Visa •• 4821', delivery: 'Delivered Oct 16', savings: 280000,
    items: [
      { name: 'Weekly grocery bundle', qty: 1, price: 2450000 },
      { name: 'Household cleaning set', qty: 1, price: 620000 },
      { name: 'Fresh produce box', qty: 1, price: 350000 },
    ],
  },
].map((order) => ({
  ...order,
  total: order.items.reduce((acc, item) => acc + item.qty * item.price, 0),
  count: order.items.reduce((acc, item) => acc + item.qty, 0),
}));

const notifications = [
  {
    id: 'n1', title: 'Price drop on your watchlist', body: 'Sony WH-1000XM5 is now 19% below its 6-month average.',
    time: new Date(now - 2 * 3600000).toISOString(), unread: true, tone: 'success', icon: 'tag', route: 'compare',
  },
  {
    id: 'n2', title: 'Fashion budget almost used', body: 'You have used 98% of your Fashion budget this month.',
    time: new Date(now - 5 * 3600000).toISOString(), unread: true, tone: 'warning', icon: 'alert-triangle', route: 'budget',
  },
  {
    id: 'n3', title: 'Order SS-1048 delivered', body: 'Your Whole Foods order arrived. Tap to view the receipt.',
    time: new Date(now - 1 * day).toISOString(), unread: true, tone: 'info', icon: 'truck', route: 'history',
  },
  {
    id: 'n4', title: 'Your weekly report is ready', body: 'You saved ₫420,000 more than last week. See the breakdown.',
    time: new Date(now - 2 * day).toISOString(), unread: false, tone: 'info', icon: 'chart', route: 'analytics',
  },
  {
    id: 'n5', title: 'AI found 3 smarter swaps', body: 'Switch retailers on three list items to save about ₫420,000.',
    time: new Date(now - 3 * day).toISOString(), unread: false, tone: 'success', icon: 'sparkles', route: 'assistant',
  },
];

const alerts = [
  { id: 'a1', productId: 'p-headphones', target: 5900000, active: true, createdAt: new Date(now - 6 * day).toISOString() },
  { id: 'a2', productId: 'p-laptop', target: 25900000, active: true, createdAt: new Date(now - 12 * day).toISOString() },
  { id: 'a3', productId: 'p-speaker', target: 2990000, active: false, createdAt: new Date(now - 18 * day).toISOString() },
];

export const SPENDING_TREND = [
  { label: 'Dec', value: 12400000, previous: 11900000 },
  { label: 'Jan', value: 14800000, previous: 13200000 },
  { label: 'Feb', value: 13100000, previous: 12800000 },
  { label: 'Mar', value: 15200000, previous: 14000000 },
  { label: 'Apr', value: 17800000, previous: 16400000 },
  { label: 'May', value: 14600000, previous: 13900000 },
  { label: 'Jun', value: 21400000, previous: 19800000 },
  { label: 'Jul', value: 18900000, previous: 17200000 },
  { label: 'Aug', value: 16200000, previous: 15400000 },
  { label: 'Sep', value: 19100000, previous: 17900000 },
  { label: 'Oct', value: 18900000, previous: 18200000 },
  { label: 'Nov', value: 19420000, previous: 18900000 },
];

export const WEEKLY_SPEND = [
  { label: 'Mon', value: 820000 },
  { label: 'Tue', value: 460000 },
  { label: 'Wed', value: 1240000 },
  { label: 'Thu', value: 390000 },
  { label: 'Fri', value: 980000 },
  { label: 'Sat', value: 1620000 },
  { label: 'Sun', value: 720000 },
];

export const RETAILER_SPEND = [
  { label: 'Shopee', value: 8200000, color: '#ee4d2d' },
  { label: 'Lazada', value: 4600000, color: '#1a2e8a' },
  { label: 'Tiki', value: 3100000, color: '#1a94ff' },
  { label: 'Uniqlo', value: 2460000, color: '#f59e0b' },
  { label: 'Whole Foods', value: 1250000, color: '#16a34a' },
];

export const TOP_PRODUCTS = [
  { name: 'Sony WH-1000XM5', value: 6490000, image: 'assets/img/products/headphones.svg' },
  { name: 'Nike Pegasus 41', value: 3290000, image: 'assets/img/products/sneakers.svg' },
  { name: 'JBL Charge 5', value: 3490000, image: 'assets/img/products/speaker.svg' },
  { name: 'Xiaomi Desk Lamp', value: 890000, image: 'assets/img/products/lamp.svg' },
];

export const AI_SUGGESTIONS = [
  { icon: 'wallet', label: 'Analyze my budget', prompt: 'Analyze my budget and tell me where I can save.' },
  { icon: 'list-checks', label: 'Optimize my list', prompt: 'Optimize my shopping list for this week.' },
  { icon: 'tag', label: 'Find the best deals', prompt: 'Find the best deals on my watchlist.' },
  { icon: 'utensils', label: 'Plan meals', prompt: 'Suggest three dinners using what is on my list.' },
];

export const CHAT_GREETING = `Hi Alex! I'm your Smart Shopping assistant. I can see your budget, list and price alerts in real time.

What would you like to do today?`;

export function createInitialState() {
  const clone = (value) => JSON.parse(JSON.stringify(value));
  return {
    version: SCHEMA_VERSION,
    user: {
      name: 'Alex Nguyen',
      email: 'alex.nguyen@smartsaving.app',
      phone: '+84 90 123 4567',
      plan: 'Plus',
      joined: '2025-03-14',
    },
    settings: {
      theme: 'light',
      currency: 'VND',
      compactNumbers: false,
      motion: 'full',
      density: 'comfortable',
      startPage: 'dashboard',
      notifications: {
        deals: true,
        budget: true,
        priceDrops: true,
        weekly: false,
        orders: true,
      },
    },
    products: clone(products),
    list: clone(list),
    budget: clone(budget),
    transactions: clone(transactions),
    orders: clone(orders),
    notifications: clone(notifications),
    alerts: clone(alerts),
    chat: [],
    meta: {
      savings: 1840000,
      itemsBought: 47,
      seededAt: new Date().toISOString(),
    },
  };
}
