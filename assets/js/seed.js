/* ============================================================
   SEED — realistic starting data for the demo workspace.
   Every amount keeps its original currency + rate snapshot.
   ============================================================ */
import { FALLBACK_RATES, monthKey, shiftMonth } from './money.js';

export const STORES = ['WinMart', 'Co.opmart', 'Big C', 'AEON'];

export const EXPENSE_CATEGORIES = [
  'groceries',
  'dining',
  'household',
  'transport',
  'health',
  'entertainment',
  'other',
];

export const PRODUCT_CATEGORIES = [
  'dairy',
  'meat',
  'produce',
  'pantry',
  'household',
  'beverage',
  'school',
];

function dateIso(year, month, day, hour = 12) {
  return new Date(year, month - 1, day, hour, 0, 0).toISOString();
}

function currentMonthDate(day, hour = 12) {
  const now = new Date();
  return dateIso(now.getFullYear(), now.getMonth() + 1, day, hour);
}

function previousMonthDate(day, hour = 12) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - 1, day, hour, 0, 0);
  return date.toISOString();
}

const RATE_VND = FALLBACK_RATES.VND;

function vnd(amount) {
  return { amount, currency: 'VND', rate: RATE_VND };
}

function tx(id, iso, note, category, amount, currency, rate, store) {
  return {
    id,
    date: iso,
    note,
    category,
    store: store || '',
    money: { amount, currency, rate },
  };
}

export function createSeed() {
  const current = monthKey();
  const previous = shiftMonth(current, -1);
  const [cy, cm] = current.split('-').map(Number);

  const products = [
    {
      id: 'p1', name: 'Sữa tươi TH 1L', nameEn: 'TH fresh milk 1L', emoji: '🥛', category: 'dairy', unit: '1L',
      offers: [
        { store: 'WinMart', money: vnd(32000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(33500), updatedAt: currentMonthDate(20) },
        { store: 'Big C', money: vnd(31500), updatedAt: currentMonthDate(21) },
        { store: 'AEON', money: vnd(34000), updatedAt: currentMonthDate(19) },
      ],
    },
    {
      id: 'p2', name: 'Trứng gà ta 10 quả', nameEn: 'Free-range eggs, 10', emoji: '🥚', category: 'dairy', unit: '10 quả',
      offers: [
        { store: 'WinMart', money: vnd(45000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(43000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(46500), updatedAt: currentMonthDate(20) },
        { store: 'AEON', money: vnd(44000), updatedAt: currentMonthDate(18) },
      ],
    },
    {
      id: 'p3', name: 'Gạo ST25 5kg', nameEn: 'ST25 rice 5kg', emoji: '🍚', category: 'pantry', unit: '5kg',
      offers: [
        { store: 'WinMart', money: vnd(185000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(179000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(189000), updatedAt: currentMonthDate(19) },
        { store: 'AEON', money: vnd(195000), updatedAt: currentMonthDate(17) },
      ],
    },
    {
      id: 'p4', name: 'Cà chua 1kg', nameEn: 'Tomatoes 1kg', emoji: '🍅', category: 'produce', unit: '1kg',
      offers: [
        { store: 'WinMart', money: vnd(25000), updatedAt: currentMonthDate(21) },
        { store: 'Co.opmart', money: vnd(27000), updatedAt: currentMonthDate(20) },
        { store: 'Big C', money: vnd(23500), updatedAt: currentMonthDate(21) },
        { store: 'AEON', money: vnd(26000), updatedAt: currentMonthDate(19) },
      ],
    },
    {
      id: 'p5', name: 'Ức gà 1kg', nameEn: 'Chicken breast 1kg', emoji: '🍗', category: 'meat', unit: '1kg',
      offers: [
        { store: 'WinMart', money: vnd(120000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(115000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(125000), updatedAt: currentMonthDate(20) },
        { store: 'AEON', money: vnd(118000), updatedAt: currentMonthDate(18) },
      ],
    },
    {
      id: 'p6', name: 'Dầu ăn Simply 1L', nameEn: 'Simply cooking oil 1L', emoji: '🫗', category: 'pantry', unit: '1L',
      offers: [
        { store: 'WinMart', money: vnd(68000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(65000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(70000), updatedAt: currentMonthDate(19) },
        { store: 'AEON', money: vnd(66000), updatedAt: currentMonthDate(18) },
      ],
    },
    {
      id: 'p7', name: 'Nước giặt Ariel 3kg', nameEn: 'Ariel laundry liquid 3kg', emoji: '🧴', category: 'household', unit: '3kg',
      offers: [
        { store: 'WinMart', money: vnd(245000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(238000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(229000), updatedAt: currentMonthDate(20) },
        { store: 'AEON', money: vnd(242000), updatedAt: currentMonthDate(18) },
      ],
    },
    {
      id: 'p8', name: 'Cà phê G7 3in1 (50 gói)', nameEn: 'G7 3-in-1 coffee (50 sachets)', emoji: '☕', category: 'beverage', unit: '50 gói',
      offers: [
        { store: 'WinMart', money: vnd(132000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(128000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(135000), updatedAt: currentMonthDate(19) },
        { store: 'AEON', money: vnd(126000), updatedAt: currentMonthDate(21) },
      ],
    },
    {
      id: 'p9', name: 'Bút bi Thiên Long (10 cái)', nameEn: 'Thien Long pens (10)', emoji: '🖊️', category: 'school', unit: '10 cái',
      offers: [
        { store: 'WinMart', money: vnd(55000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(52000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(50000), updatedAt: currentMonthDate(20) },
        { store: 'AEON', money: vnd(54000), updatedAt: currentMonthDate(18) },
      ],
    },
    {
      id: 'p10', name: 'Khăn giấy Pulppy (5 gói)', nameEn: 'Pulppy tissues (5 packs)', emoji: '🧻', category: 'household', unit: '5 gói',
      offers: [
        { store: 'WinMart', money: vnd(62000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(59000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(64000), updatedAt: currentMonthDate(19) },
        { store: 'AEON', money: vnd(58000), updatedAt: currentMonthDate(21) },
      ],
    },
    {
      id: 'p11', name: 'Sữa chua Vinamilk (4 hộp)', nameEn: 'Vinamilk yogurt (4 cups)', emoji: '🥣', category: 'dairy', unit: '4 hộp',
      offers: [
        { store: 'WinMart', money: vnd(32000), updatedAt: currentMonthDate(20) },
        { store: 'Co.opmart', money: vnd(30000), updatedAt: currentMonthDate(21) },
        { store: 'Big C', money: vnd(31000), updatedAt: currentMonthDate(20) },
        { store: 'AEON', money: vnd(33000), updatedAt: currentMonthDate(18) },
      ],
    },
    {
      id: 'p12', name: 'Táo Fuji 1kg', nameEn: 'Fuji apples 1kg', emoji: '🍎', category: 'produce', unit: '1kg',
      offers: [
        { store: 'WinMart', money: vnd(89000), updatedAt: currentMonthDate(21) },
        { store: 'Co.opmart', money: vnd(92000), updatedAt: currentMonthDate(20) },
        { store: 'Big C', money: vnd(85000), updatedAt: currentMonthDate(21) },
        { store: 'AEON', money: vnd(87000), updatedAt: currentMonthDate(19) },
      ],
    },
  ];

  const lists = [
    {
      id: 'l1',
      name: 'Siêu thị tuần này',
      nameEn: 'Weekly groceries',
      budget: vnd(1200000),
      createdAt: currentMonthDate(18),
      items: [
        { id: 'i1', name: 'Sữa tươi TH 1L', nameEn: 'TH fresh milk 1L', qty: 2, price: vnd(32000), done: true },
        { id: 'i2', name: 'Trứng gà ta 10 quả', nameEn: 'Free-range eggs, 10', qty: 1, price: vnd(45000), done: true },
        { id: 'i3', name: 'Gạo ST25 5kg', nameEn: 'ST25 rice 5kg', qty: 1, price: vnd(185000), done: false },
        { id: 'i4', name: 'Cà chua 1kg', nameEn: 'Tomatoes 1kg', qty: 1.5, price: vnd(25000), done: false },
        { id: 'i5', name: 'Ức gà 1kg', nameEn: 'Chicken breast 1kg', qty: 1, price: vnd(120000), done: false },
        { id: 'i6', name: 'Rau cải thìa 500g', nameEn: 'Bok choy 500g', qty: 2, price: vnd(18000), done: false },
      ],
    },
    {
      id: 'l2',
      name: 'Đồ dùng học tập',
      nameEn: 'School supplies',
      budget: vnd(600000),
      createdAt: currentMonthDate(12),
      items: [
        { id: 'i7', name: 'Vở kẻ ngang 96 trang', nameEn: 'Lined notebook, 96 pages', qty: 5, price: vnd(12000), done: false },
        { id: 'i8', name: 'Bút bi xanh', nameEn: 'Blue ballpoint pens', qty: 10, price: vnd(5000), done: false },
        { id: 'i9', name: 'Balo học sinh', nameEn: 'School backpack', qty: 1, price: vnd(320000), done: true },
        { id: 'i10', name: 'Hộp bút', nameEn: 'Pencil case', qty: 1, price: vnd(85000), done: false },
      ],
    },
    {
      id: 'l3',
      name: 'Tiệc cuối tuần',
      nameEn: 'Weekend barbecue',
      budget: vnd(700000),
      createdAt: currentMonthDate(19),
      items: [
        { id: 'i11', name: 'Thịt bò Úc 1kg', nameEn: 'Australian beef 1kg', qty: 1, price: vnd(320000), done: false },
        { id: 'i12', name: 'Tôm sú 500g', nameEn: 'Tiger prawns 500g', qty: 1, price: vnd(220000), done: false },
        { id: 'i13', name: 'Rau củ tổng hợp', nameEn: 'Mixed vegetables', qty: 2, price: vnd(45000), done: false },
        { id: 'i14', name: 'Nước ngọt 1.5L', nameEn: 'Soft drink 1.5L', qty: 4, price: vnd(22000), done: false },
        { id: 'i15', name: 'Than hoa 3kg', nameEn: 'Charcoal 3kg', qty: 1, price: vnd(65000), done: false },
      ],
    },
  ];

  const transactions = [
    tx('t1', currentMonthDate(21), 'Siêu thị cuối tuần', 'groceries', 685000, 'VND', RATE_VND, 'WinMart'),
    tx('t2', currentMonthDate(20), 'Cà phê với đồng nghiệp', 'dining', 185000, 'VND', RATE_VND, 'Highlands Coffee'),
    tx('t3', currentMonthDate(19), 'Nước giặt & khăn giấy', 'household', 380000, 'VND', RATE_VND, 'Co.opmart'),
    tx('t4', currentMonthDate(18), 'Đổ xăng xe máy', 'transport', 150000, 'VND', RATE_VND, 'Petrolimex'),
    tx('t5', currentMonthDate(17), 'Vitamin & khẩu trang', 'health', 480000, 'VND', RATE_VND, 'Pharmacity'),
    tx('t6', currentMonthDate(16), 'Vé xem phim', 'entertainment', 320000, 'VND', RATE_VND, 'CGV'),
    tx('t7', currentMonthDate(15), 'Bữa tối gia đình', 'dining', 650000, 'VND', RATE_VND, 'Nhà hàng Sen'),
    tx('t8', currentMonthDate(14), 'Gạo & dầu ăn', 'groceries', 1240000, 'VND', RATE_VND, 'Big C'),
    tx('t9', currentMonthDate(12), 'USB-C hub cho laptop', 'household', 42.9, 'USD', 1, 'Amazon'),
    tx('t10', currentMonthDate(11), 'Trái cây & sữa', 'groceries', 458000, 'VND', RATE_VND, 'AEON'),
    tx('t11', currentMonthDate(10), 'Gửi xe tháng', 'transport', 220000, 'VND', RATE_VND, 'Parking'),
    tx('t12', currentMonthDate(9), 'Boots vitamins', 'health', 12.5, 'GBP', 0.79, 'Boots'),
    tx('t13', currentMonthDate(8), 'Ăn trưa văn phòng', 'dining', 240000, 'VND', RATE_VND, 'Office canteen'),
    tx('t14', currentMonthDate(7), 'Đồ dùng nhà bếp', 'household', 520000, 'VND', RATE_VND, 'IKEA'),
    tx('t15', currentMonthDate(6), 'Rau củ & trứng', 'groceries', 320000, 'VND', RATE_VND, 'Co.opmart'),
    tx('t16', currentMonthDate(5), 'Sách cho con', 'other', 260000, 'VND', RATE_VND, 'Fahasa'),
    tx('t17', currentMonthDate(4), 'Trà sữa', 'dining', 420000, 'VND', RATE_VND, 'Phúc Long'),
    tx('t18', currentMonthDate(2), 'Bánh kẹo tiếp khách', 'groceries', 156000, 'VND', RATE_VND, 'WinMart'),
    tx('t19', previousMonthDate(28), 'Mua sắm cuối tháng', 'groceries', 890000, 'VND', RATE_VND, 'WinMart'),
    tx('t20', previousMonthDate(24), 'Quà sinh nhật', 'other', 750000, 'VND', RATE_VND, 'Shopee'),
    tx('t21', previousMonthDate(20), 'Uniqlo heattech', 'other', 3990, 'JPY', 151, 'Uniqlo'),
    tx('t22', previousMonthDate(16), 'Carrefour groceries', 'groceries', 23.4, 'EUR', 0.92, 'Carrefour'),
    tx('t23', previousMonthDate(12), 'Điện thoại & internet', 'household', 199000, 'VND', RATE_VND, 'Viettel'),
    tx('t24', previousMonthDate(7), 'Bữa tối cuối tuần', 'dining', 560000, 'VND', RATE_VND, 'Pizza 4P’s'),
    tx('t25', previousMonthDate(3), 'Xăng & rửa xe', 'transport', 180000, 'VND', RATE_VND, 'Petrolimex'),
    tx('t26', previousMonthDate(26), 'Sách kỹ năng', 'other', 199000, 'VND', RATE_VND, 'Tiki'),
  ];

  return {
    version: 1,
    createdAt: new Date().toISOString(),
    settings: {
      language: 'vi',
      currency: 'VND',
      theme: 'light',
      density: 'comfortable',
      motion: 'full',
      aiConsent: true,
    },
    rates: {
      base: 'USD',
      rates: { ...FALLBACK_RATES },
      updatedAt: null,
      fetchedAt: null,
      source: 'offline',
    },
    ratesMeta: { lastAttemptAt: null, lastError: null },
    budget: {
      month: current,
      total: vnd(12000000),
      allocations: {
        groceries: vnd(4500000),
        dining: vnd(2000000),
        household: vnd(1500000),
        transport: vnd(1000000),
        health: vnd(1200000),
        entertainment: vnd(800000),
        other: vnd(1000000),
      },
    },
    budgetHistory: [
      {
        month: previous,
        total: vnd(11500000),
        allocations: {
          groceries: vnd(4200000),
          dining: vnd(2000000),
          household: vnd(1500000),
          transport: vnd(1000000),
          health: vnd(1000000),
          entertainment: vnd(800000),
          other: vnd(1000000),
        },
      },
    ],
    lists,
    transactions,
    products,
    wishlist: ['p8', 'p10'],
    ai: { messages: [] },
    notificationsReadAt: null,
    lastBackupAt: null,
    seedMeta: { currentMonth: current, previousMonth: previous, year: cy, month: cm },
  };
}
