'use strict';

const fs = require('fs');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');
const { createSchema } = require('./schema');

/* ------------------------------------------------------------------ */
/* Reference data                                                      */
/* ------------------------------------------------------------------ */

const CATEGORIES = [
  { slug: 'groceries',   name: 'Thực phẩm & Đi chợ',  color: '#2563eb', icon: 'cart',     weight: 24 },
  { slug: 'dining',      name: 'Ăn uống & Cà phê',    color: '#0ea5e9', icon: 'cup',      weight: 20 },
  { slug: 'bills',       name: 'Hóa đơn & Tiện ích',  color: '#64748b', icon: 'receipt',  weight: 8 },
  { slug: 'home',        name: 'Nhà cửa & Nội thất',  color: '#8b5cf6', icon: 'home',     weight: 7 },
  { slug: 'fashion',     name: 'Thời trang',          color: '#ec4899', icon: 'shirt',    weight: 8 },
  { slug: 'electronics', name: 'Điện tử & Gia dụng',  color: '#14b8a6', icon: 'device',   weight: 6 },
  { slug: 'health',      name: 'Sức khỏe & Làm đẹp',  color: '#22c55e', icon: 'heart',    weight: 6 },
  { slug: 'travel',      name: 'Du lịch & Giải trí',  color: '#f59e0b', icon: 'plane',    weight: 7 },
  { slug: 'education',   name: 'Giáo dục & Sách',     color: '#6366f1', icon: 'book',     weight: 4 },
  { slug: 'gifts',       name: 'Quà tặng & Dịp lễ',   color: '#ef4444', icon: 'gift',     weight: 5 },
];

const CURRENCIES = [
  { code: 'VND', name: 'Việt Nam đồng',      symbol: '₫',  decimals: 0 },
  { code: 'USD', name: 'Đô la Mỹ',           symbol: '$',  decimals: 2 },
  { code: 'EUR', name: 'Euro',               symbol: '€',  decimals: 2 },
  { code: 'JPY', name: 'Yên Nhật',           symbol: '¥',  decimals: 0 },
  { code: 'GBP', name: 'Bảng Anh',           symbol: '£',  decimals: 2 },
  { code: 'THB', name: 'Baht Thái',          symbol: '฿',  decimals: 2 },
  { code: 'SGD', name: 'Đô la Singapore',    symbol: 'S$', decimals: 2 },
];

const CURRENCY_DECIMALS = Object.fromEntries(CURRENCIES.map((c) => [c.code, c.decimals]));

const DOMESTIC_STORES = {
  groceries: ['WinMart', 'Co.opmart', 'Bách Hóa Xanh', 'Lotte Mart', 'Big C', 'AEON Mall'],
  dining: ['Highlands Coffee', 'Phúc Long', 'The Coffee House', 'Starbucks', 'ShopeeFood', 'GrabFood'],
  home: ['JYSK', 'Điện Máy Xanh', 'Lotte Mart', 'AEON Mall', 'Nội thất Hòa Phát'],
  fashion: ['Uniqlo', 'Zara', 'Nike', 'Adidas', 'Shopee', 'Lazada'],
  electronics: ['CellphoneS', 'FPT Shop', 'Thế Giới Di Động', 'Điện Máy Xanh', 'Shopee', 'Lazada', 'Tiki'],
  health: ['Nhà Thuốc Long Châu', 'Watsons', 'Guardian', 'Pharmacity'],
  travel: ['Vietnam Airlines', 'Vietjet Air', 'Agoda', 'Booking.com', 'CGV Cinemas', 'Galaxy Cinema', 'Grab'],
  education: ['Fahasa', 'Nhà sách Phương Nam', 'Tiki', 'KTDC Education'],
  gifts: ['Shopee', 'Tiki', 'AEON Mall', 'Hasfarm', 'Bánh trung thu Kinh Đô'],
  bills: ['EVN Hà Nội', 'Cấp nước Hà Nội', 'FPT Telecom', 'Viettel', 'Netflix', 'Vinhomes'],
};

const FOREIGN_STORES = {
  groceries: ['Don Quijote', 'Marks & Spencer'],
  dining: ['Ichiran Ramen', 'Le Petit Bistro'],
  home: ['Muji Japan', 'IKEA'],
  fashion: ['ASOS', 'Zalando', 'Uniqlo Japan'],
  electronics: ['Amazon US', 'Bic Camera', 'B&H Photo'],
  health: ['iHerb', 'Watsons Singapore'],
  travel: ['Agoda', 'Booking.com', 'Airbnb', 'JR East'],
  education: ['Amazon Books', 'Kinokuniya'],
  gifts: ['Don Quijote', 'Chatuchak Market', 'Harrods'],
  bills: [],
};

const STORE_META = {
  'WinMart': ['Hà Nội', 'Việt Nam'], 'Co.opmart': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'Bách Hóa Xanh': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Lotte Mart': ['Hà Nội', 'Việt Nam'],
  'Big C': ['Hà Nội', 'Việt Nam'], 'AEON Mall': ['Hà Nội', 'Việt Nam'],
  'Highlands Coffee': ['Hà Nội', 'Việt Nam'], 'Phúc Long': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'The Coffee House': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Starbucks': ['Hà Nội', 'Việt Nam'],
  'ShopeeFood': ['TP. Hồ Chí Minh', 'Việt Nam'], 'GrabFood': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'JYSK': ['Hà Nội', 'Việt Nam'], 'Điện Máy Xanh': ['Hà Nội', 'Việt Nam'],
  'Nội thất Hòa Phát': ['Hà Nội', 'Việt Nam'], 'Uniqlo': ['Hà Nội', 'Việt Nam'],
  'Zara': ['Hà Nội', 'Việt Nam'], 'Nike': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'Adidas': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Shopee': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'Lazada': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Tiki': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'CellphoneS': ['Hà Nội', 'Việt Nam'], 'FPT Shop': ['Hà Nội', 'Việt Nam'],
  'Thế Giới Di Động': ['Hà Nội', 'Việt Nam'], 'Nhà Thuốc Long Châu': ['Hà Nội', 'Việt Nam'],
  'Watsons': ['Hà Nội', 'Việt Nam'], 'Guardian': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'Pharmacity': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Vietnam Airlines': ['Hà Nội', 'Việt Nam'],
  'Vietjet Air': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Agoda': ['Singapore', 'Singapore'],
  'Booking.com': ['Amsterdam', 'Hà Lan'], 'CGV Cinemas': ['Hà Nội', 'Việt Nam'],
  'Galaxy Cinema': ['TP. Hồ Chí Minh', 'Việt Nam'], 'Grab': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'Fahasa': ['Hà Nội', 'Việt Nam'], 'Nhà sách Phương Nam': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'KTDC Education': ['Hà Nội', 'Việt Nam'], 'Hasfarm': ['Hà Nội', 'Việt Nam'],
  'Bánh trung thu Kinh Đô': ['TP. Hồ Chí Minh', 'Việt Nam'], 'EVN Hà Nội': ['Hà Nội', 'Việt Nam'],
  'Cấp nước Hà Nội': ['Hà Nội', 'Việt Nam'], 'FPT Telecom': ['Hà Nội', 'Việt Nam'],
  'Viettel': ['Hà Nội', 'Việt Nam'], 'Netflix': ['TP. Hồ Chí Minh', 'Việt Nam'],
  'Vinhomes': ['Hà Nội', 'Việt Nam'],
  'Amazon US': ['Seattle', 'Hoa Kỳ'], 'B&H Photo': ['New York', 'Hoa Kỳ'],
  'Bic Camera': ['Tokyo', 'Nhật Bản'], 'Don Quijote': ['Tokyo', 'Nhật Bản'],
  'Uniqlo Japan': ['Tokyo', 'Nhật Bản'], 'Muji Japan': ['Tokyo', 'Nhật Bản'],
  'Kinokuniya': ['Tokyo', 'Nhật Bản'], 'JR East': ['Tokyo', 'Nhật Bản'],
  'Ichiran Ramen': ['Tokyo', 'Nhật Bản'], 'Hotel Gracery Shinjuku': ['Tokyo', 'Nhật Bản'],
  'ASOS': ['London', 'Anh'], 'Harrods': ['London', 'Anh'],
  'Zalando': ['Berlin', 'Đức'], 'IKEA': ['Leiden', 'Hà Lan'],
  'Galeries Lafayette': ['Paris', 'Pháp'], 'Le Petit Bistro': ['Paris', 'Pháp'],
  'Louvre Museum': ['Paris', 'Pháp'], 'Airbnb': ['San Francisco', 'Hoa Kỳ'],
  'Chatuchak Market': ['Bangkok', 'Thái Lan'], 'CentralWorld': ['Bangkok', 'Thái Lan'],
  'Marks & Spencer': ['London', 'Anh'], 'Watsons Singapore': ['Singapore', 'Singapore'],
  'iHerb': ['California', 'Hoa Kỳ'], 'Amazon Books': ['Seattle', 'Hoa Kỳ'],
};

const STORE_CURRENCY = {};
for (const names of Object.values(FOREIGN_STORES)) {
  for (const name of names) {
    if (['Amazon US', 'B&H Photo', 'Airbnb', 'Amazon Books', 'iHerb'].includes(name)) STORE_CURRENCY[name] = 'USD';
    else if (['Bic Camera', 'Don Quijote', 'Uniqlo Japan', 'Muji Japan', 'Kinokuniya', 'JR East', 'Ichiran Ramen', 'Hotel Gracery Shinjuku'].includes(name)) STORE_CURRENCY[name] = 'JPY';
    else if (['ASOS', 'Harrods', 'Marks & Spencer'].includes(name)) STORE_CURRENCY[name] = 'GBP';
    else if (['Zalando', 'IKEA', 'Galeries Lafayette', 'Le Petit Bistro', 'Louvre Museum', 'Booking.com'].includes(name)) STORE_CURRENCY[name] = 'EUR';
    else if (['Chatuchak Market', 'CentralWorld'].includes(name)) STORE_CURRENCY[name] = 'THB';
    else if (['Watsons Singapore'].includes(name)) STORE_CURRENCY[name] = 'SGD';
  }
}

const ITEM_POOLS = {
  groceries: ['Rau củ hữu cơ', 'Thịt heo ba chỉ', 'Cá hồi Na Uy', 'Gạo ST25 5kg', 'Sữa tươi TH True Milk', 'Trứng gà ta', 'Trái cây nhập khẩu', 'Nước mắm Phú Quốc', 'Bánh mì nguyên cám', 'Cà phê rang xay'],
  dining: ['Cà phê sữa đá', 'Bữa trưa văn phòng', 'Trà sữa', 'Bánh mì thịt', 'Buffet tối', 'Pizza', 'Sushi', 'Nước ép trái cây', 'Bữa sáng'],
  home: ['Gối tựa lưng', 'Đèn bàn', 'Kệ sách', 'Chăn ga', 'Nồi chiên không dầu', 'Máy lọc không khí', 'Bộ dao thớt', 'Sofa', 'Bàn cà phê'],
  fashion: ['Áo sơ mi', 'Quần jeans', 'Giày sneaker', 'Túi xách', 'Áo khoác', 'Váy', 'Phụ kiện', 'Áo thun'],
  electronics: ['Tai nghe Bluetooth', 'Sạc dự phòng', 'Chuột không dây', 'Màn hình 27"', 'Laptop', 'Điện thoại', 'Máy ảnh', 'Ổ cứng SSD', 'Máy lọc nước'],
  health: ['Vitamin C', 'Kem chống nắng', 'Sữa rửa mặt', 'Thuốc cảm', 'Máy đo huyết áp', 'Khẩu trang', 'Dầu gội'],
  travel: ['Vé máy bay', 'Khách sạn 2 đêm', 'Vé tham quan', 'Thuê xe', 'Bảo hiểm du lịch', 'Bữa tối tại địa phương', 'Vé xem phim'],
  education: ['Sách kỹ năng', 'Khóa học online', 'Văn phòng phẩm', 'Truyện tranh', 'Từ điển', 'Sách chuyên môn'],
  gifts: ['Hộp quà Tết', 'Hoa tươi', 'Bánh trung thu', 'Quà sinh nhật', 'Đồ lưu niệm', 'Thiệp chúc mừng'],
  bills: ['Hóa đơn điện', 'Hóa đơn nước', 'Internet tháng', 'Điện thoại trả sau', 'Phí quản lý chung cư', 'Gói Netflix'],
};

const NOTE_POOLS = {
  groceries: ['Mua thực phẩm cho tuần', 'Bổ sung rau củ và trái cây', 'Mua đồ cho bữa tối', 'Đi chợ cuối tuần', 'Mua sữa và đồ khô'],
  dining: ['Cà phê với khách hàng', 'Bữa trưa văn phòng', 'Họp nhóm cuối tuần', 'Ăn tối cùng gia đình', 'Đặt đồ ăn giao tận nhà'],
  home: ['Đồ dùng cho phòng khách', 'Thay thế thiết bị cũ', 'Trang trí lại góc làm việc', 'Mua đồ dùng thiết yếu'],
  fashion: ['Bổ sung đồ công sở', 'Mua giày cho mùa mới', 'Quà tặng thời trang', 'Đồ mặc hằng ngày'],
  electronics: ['Nâng cấp thiết bị làm việc', 'Phụ kiện cho máy tính', 'Thiết bị gia dụng thông minh', 'Thay thế thiết bị hỏng'],
  health: ['Mua thuốc theo đơn', 'Chăm sóc da và sức khỏe', 'Bổ sung vitamin', 'Khám sức khỏe định kỳ'],
  travel: ['Chuyến đi cuối tuần', 'Đặt phòng cho chuyến công tác', 'Vé tham quan và trải nghiệm', 'Di chuyển trong thành phố'],
  education: ['Sách chuyên môn', 'Khóa học nâng cao kỹ năng', 'Văn phòng phẩm cho công việc', 'Tài liệu học tập'],
  gifts: ['Quà sinh nhật', 'Quà cho gia đình', 'Hoa và quà dịp lễ', 'Quà cảm ơn đối tác'],
  bills: ['Thanh toán hóa đơn tháng', 'Phí dịch vụ định kỳ', 'Hóa đơn tiện ích', 'Gói đăng ký hằng tháng'],
};

const AMOUNT_RANGES = {
  groceries: [120000, 1600000, 1.7],
  dining: [45000, 900000, 1.9],
  home: [180000, 6500000, 2.2],
  fashion: [250000, 4500000, 2.0],
  electronics: [450000, 22000000, 2.6],
  health: [90000, 1800000, 2.0],
  travel: [350000, 14000000, 2.3],
  education: [120000, 2500000, 2.0],
  gifts: [150000, 3200000, 2.0],
  bills: [180000, 2800000, 1.2],
};

const FOREIGN_CHANCE = {
  groceries: 0.02, dining: 0.01, home: 0.04, fashion: 0.08, electronics: 0.1,
  health: 0.01, travel: 0.28, education: 0.03, gifts: 0.05, bills: 0,
};

const BASE_BUDGET = {
  groceries: 8000000, dining: 4500000, bills: 3500000, home: 3000000, fashion: 2500000,
  electronics: 4000000, health: 1500000, travel: 4000000, education: 1200000, gifts: 1500000,
};

const SPECIAL_BUDGET_FACTORS = {
  '2026-11|electronics': 0.72,
  '2026-10|home': 0.9,
  '2026-07|travel': 0.78,
  '2026-07|electronics': 0.9,
  '2026-11|dining': 0.95,
  '2026-05|groceries': 1.02,
  '2026-09|education': 0.88,
};

const EVENTS = [
  { date: '2025-12-14', time: '15:20', category: 'gifts', store: 'Shopee', amount: 2850000, note: 'Quà Giáng sinh cho gia đình' },
  { date: '2025-12-20', time: '10:45', category: 'gifts', store: 'AEON Mall', amount: 5200000, note: 'Quà Tết và đồ dùng dịp lễ' },
  { date: '2025-12-28', time: '09:10', category: 'travel', store: 'Vietnam Airlines', amount: 7600000, note: 'Vé máy bay về quê dịp Tết' },
  { date: '2026-02-07', time: '08:40', category: 'groceries', store: 'WinMart', amount: 3200000, note: 'Mua sắm Tết Nguyên đán' },
  { date: '2026-03-15', time: '14:05', category: 'travel', store: 'Agoda', amount: 7600000, note: 'Đặt phòng cho chuyến đi Đà Nẵng' },
  { date: '2026-04-08', time: '07:30', category: 'travel', store: 'Vietnam Airlines', amount: 18900000, note: 'Vé máy bay Hà Nội – Paris' },
  { date: '2026-04-10', time: '16:15', category: 'fashion', store: 'Galeries Lafayette', amount: 12400000, note: 'Mua sắm tại Paris' },
  { date: '2026-04-11', time: '10:20', category: 'travel', store: 'Louvre Museum', amount: 1600000, note: 'Vé tham quan bảo tàng Louvre' },
  { date: '2026-04-13', time: '19:40', category: 'dining', store: 'Le Petit Bistro', amount: 2400000, note: 'Bữa tối tại Paris' },
  { date: '2026-06-21', time: '11:00', category: 'home', store: 'Điện Máy Xanh', amount: 12400000, note: 'Máy lọc nước cho gia đình' },
  { date: '2026-07-12', time: '06:50', category: 'travel', store: 'Vietnam Airlines', amount: 14500000, note: 'Vé máy bay Hà Nội – Tokyo' },
  { date: '2026-07-13', time: '15:00', category: 'travel', store: 'Hotel Gracery Shinjuku', amount: 14600000, note: 'Khách sạn 4 đêm tại Tokyo' },
  { date: '2026-07-14', time: '17:30', category: 'electronics', store: 'Bic Camera', amount: 7300000, note: 'Tai nghe và phụ kiện máy ảnh' },
  { date: '2026-07-15', time: '18:10', category: 'gifts', store: 'Don Quijote', amount: 3100000, note: 'Quà lưu niệm cho gia đình' },
  { date: '2026-07-16', time: '20:15', category: 'dining', store: 'Ichiran Ramen', amount: 850000, note: 'Ăn tối tại Shinjuku' },
  { date: '2026-09-02', time: '09:30', category: 'education', store: 'KTDC Education', amount: 6800000, note: 'Khóa học tiếng Anh giao tiếp' },
  { date: '2026-10-18', time: '14:20', category: 'home', store: 'JYSK', amount: 16900000, note: 'Sofa và bàn cà phê phòng khách' },
  { date: '2026-11-08', time: '10:10', category: 'electronics', store: 'FPT Shop', amount: 28990000, note: 'MacBook Air M4 cho công việc' },
  { date: '2026-11-15', time: '16:40', category: 'dining', store: 'Highlands Coffee', amount: 1850000, note: 'Tiếp khách và họp nhóm cuối tuần' },
];

const PAYMENT_METHODS = [
  ['Thẻ tín dụng', 40], ['Ví điện tử', 28], ['Thẻ ghi nợ', 15], ['Tiền mặt', 10], ['Chuyển khoản', 7],
];

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function mulberry32(a) {
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pad(n) { return String(n).padStart(2, '0'); }

function daysInMonth(year, monthIndex) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function pick(rng, list) { return list[Math.floor(rng() * list.length)]; }

function weightedPick(rng, entries) {
  const total = entries.reduce((sum, entry) => sum + entry[1], 0);
  let roll = rng() * total;
  for (const [value, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return value;
  }
  return entries[entries.length - 1][0];
}

function shuffle(rng, list) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function monthRange(start, end) {
  const months = [];
  let [year, month] = start.split('-').map(Number);
  const [endYear, endMonth] = end.split('-').map(Number);
  while (year < endYear || (year === endYear && month <= endMonth)) {
    months.push(`${year}-${pad(month)}`);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  return months;
}

function buildRates(months) {
  const rates = {};
  months.forEach((month, index) => {
    rates[month] = {
      USD: roundTo(25400 + index * 38 + Math.sin(index / 3) * 180, 0),
      EUR: roundTo(27600 + index * 55 + Math.sin(index / 4) * 300, 0),
      JPY: roundTo(167.5 + index * 0.12 + Math.sin(index / 5) * 2.8, 2),
      GBP: roundTo(32200 + index * 62 + Math.sin(index / 4) * 260, 0),
      THB: roundTo(728 + index * 2.1 + Math.sin(index / 3) * 14, 2),
      SGD: roundTo(18950 + index * 40 + Math.sin(index / 4) * 150, 0),
    };
  });
  return rates;
}

function makeItems(rng, amountOriginal, currency, categorySlug) {
  const decimals = CURRENCY_DECIMALS[currency];
  const pool = ITEM_POOLS[categorySlug];
  const count = 1 + Math.floor(rng() * Math.min(4, pool.length));
  const names = shuffle(rng, pool).slice(0, count);
  const weights = names.map(() => 0.45 + rng());
  const totalWeight = weights.reduce((sum, value) => sum + value, 0);
  const items = [];
  for (let i = 0; i < names.length; i += 1) {
    const qty = 1 + Math.floor(rng() * 3);
    let unitPrice = (amountOriginal * weights[i]) / totalWeight / qty;
    if (currency === 'VND') unitPrice = Math.max(1000, Math.round(unitPrice / 1000) * 1000);
    else unitPrice = Math.max(10 ** -decimals, roundTo(unitPrice, decimals));
    const lineTotal = roundTo(unitPrice * qty, decimals);
    items.push({ name: names[i], qty, unitPrice, lineTotal });
  }
  return items;
}

function makePurchase(rng, spec, rates) {
  const category = CATEGORIES.find((item) => item.slug === spec.category);
  const month = spec.date.slice(0, 7);
  const currency = spec.currency || 'VND';
  const rate = currency === 'VND' ? 1 : rates[month][currency];
  const decimals = CURRENCY_DECIMALS[currency];
  let amountOriginal;
  if (currency === 'VND') amountOriginal = Math.round(spec.amount / 1000) * 1000;
  else amountOriginal = Math.max(10 ** -decimals, roundTo(spec.amount / rate, decimals));
  const items = makeItems(rng, amountOriginal, currency, spec.category);
  const actualOriginal = roundTo(items.reduce((sum, item) => sum + item.lineTotal, 0), decimals);
  const amountVnd = roundTo(actualOriginal * rate, 0);
  return {
    code: null,
    purchased_at: `${spec.date}T${spec.time}:00`,
    store: spec.store,
    category,
    currency,
    amount_original: actualOriginal,
    fx_rate_to_vnd: rate,
    fx_date: `${month}-01`,
    amount_vnd: amountVnd,
    payment_method: spec.payment || weightedPick(rng, PAYMENT_METHODS),
    note: spec.note || pick(rng, NOTE_POOLS[spec.category]),
    items,
  };
}

/* ------------------------------------------------------------------ */
/* Seed                                                                */
/* ------------------------------------------------------------------ */

function seedDatabase(db) {
  const rng = mulberry32(20261122);
  const rateMonths = monthRange('2024-12', '2026-12');
  const rates = buildRates(rateMonths);
  const source = 'Tỷ giá tham chiếu nội bộ (lưu trữ)';

  db.exec('BEGIN');
  try {
    // Reference tables -------------------------------------------------
    const insertCategory = db.prepare(
      'INSERT INTO categories (slug, name, color, icon, sort_order) VALUES (?, ?, ?, ?, ?)',
    );
    CATEGORIES.forEach((category, index) => {
      insertCategory.run(category.slug, category.name, category.color, category.icon, index + 1);
    });

    const insertCurrency = db.prepare(
      'INSERT INTO currencies (code, name, symbol, decimals) VALUES (?, ?, ?, ?)',
    );
    CURRENCIES.forEach((currency) => {
      insertCurrency.run(currency.code, currency.name, currency.symbol, currency.decimals);
    });

    const insertRate = db.prepare(
      'INSERT INTO exchange_rates (currency_code, month, rate_to_vnd, as_of, source) VALUES (?, ?, ?, ?, ?)',
    );
    for (const month of rateMonths) {
      for (const code of Object.keys(rates[month])) {
        insertRate.run(code, month, rates[month][code], `${month}-01`, source);
      }
    }

    // Stores -----------------------------------------------------------
    const storeNames = new Set();
    Object.values(DOMESTIC_STORES).forEach((names) => names.forEach((name) => storeNames.add(name)));
    Object.values(FOREIGN_STORES).forEach((names) => names.forEach((name) => storeNames.add(name)));
    EVENTS.forEach((event) => storeNames.add(event.store));
    const insertStore = db.prepare('INSERT INTO stores (name, city, country) VALUES (?, ?, ?)');
    const storeIds = {};
    for (const name of [...storeNames].sort()) {
      const [city, country] = STORE_META[name] || ['Hà Nội', 'Việt Nam'];
      const result = insertStore.run(name, city, country);
      storeIds[name] = Number(result.lastInsertRowid);
    }

    // Purchases --------------------------------------------------------
    const purchases = [];
    const months = monthRange('2025-01', '2026-11');
    for (const month of months) {
      const [year, monthNumber] = month.split('-').map(Number);
      const totalDays = daysInMonth(year, monthNumber - 1);
      const lastDay = month === '2026-11' ? 21 : totalDays;
      let count = 24 + Math.floor(rng() * 11);
      if (monthNumber === 12) count += 4;
      if (month === '2026-07') count += 3;
      count = Math.max(12, Math.round((count * lastDay) / totalDays));

      for (let i = 0; i < count; i += 1) {
        const category = weightedPick(rng, CATEGORIES.map((item) => [item, item.weight]));
        const [min, max, skew] = AMOUNT_RANGES[category.slug];
        const amount = min + (max - min) * rng() ** skew;
        const day = 1 + Math.floor(rng() * lastDay);
        const hour = 8 + Math.floor(rng() * 13);
        const minute = Math.floor(rng() * 60);
        const useForeign = rng() < FOREIGN_CHANCE[category.slug];
        const foreignStores = FOREIGN_STORES[category.slug];
        const store = useForeign && foreignStores.length
          ? pick(rng, foreignStores)
          : pick(rng, DOMESTIC_STORES[category.slug]);
        const currency = useForeign ? STORE_CURRENCY[store] || 'USD' : 'VND';
        purchases.push(makePurchase(rng, {
          date: `${month}-${pad(day)}`,
          time: `${pad(hour)}:${pad(minute)}`,
          category: category.slug,
          store,
          amount,
          currency,
        }, rates));
      }
    }

    for (const event of EVENTS) {
      const currency = STORE_CURRENCY[event.store] || 'VND';
      purchases.push(makePurchase(rng, {
        date: event.date,
        time: event.time,
        category: event.category,
        store: event.store,
        amount: event.amount,
        currency,
        note: event.note,
      }, rates));
    }

    purchases.sort((a, b) => a.purchased_at.localeCompare(b.purchased_at));
    const counters = {};
    const insertPurchase = db.prepare(`
      INSERT INTO purchases
        (code, purchased_at, store_id, category_id, currency_code, amount_original,
         fx_rate_to_vnd, fx_date, amount_vnd, payment_method, note, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'completed')
    `);
    const insertItem = db.prepare(`
      INSERT INTO purchase_items (purchase_id, name, qty, unit_price, line_total)
      VALUES (?, ?, ?, ?, ?)
    `);
    const categoryIds = {};
    for (const row of db.prepare('SELECT id, slug FROM categories').all()) {
      categoryIds[row.slug] = row.id;
    }

    for (const purchase of purchases) {
      const year = purchase.purchased_at.slice(0, 4);
      counters[year] = (counters[year] || 0) + 1;
      purchase.code = `SH-${year}-${String(counters[year]).padStart(4, '0')}`;
      const result = insertPurchase.run(
        purchase.code,
        purchase.purchased_at,
        storeIds[purchase.store],
        categoryIds[purchase.category.slug],
        purchase.currency,
        purchase.amount_original,
        purchase.fx_rate_to_vnd,
        purchase.fx_date,
        purchase.amount_vnd,
        purchase.payment_method,
        purchase.note,
      );
      const purchaseId = Number(result.lastInsertRowid);
      for (const item of purchase.items) {
        insertItem.run(purchaseId, item.name, item.qty, item.unitPrice, item.lineTotal);
      }
    }

    // Budgets ----------------------------------------------------------
    const totals = new Map();
    for (const row of db.prepare(`
      SELECT category_id, substr(purchased_at, 1, 7) AS month, SUM(amount_vnd) AS total
      FROM purchases
      GROUP BY category_id, substr(purchased_at, 1, 7)
    `).all()) {
      totals.set(`${row.category_id}|${row.month}`, Number(row.total));
    }

    const insertBudget = db.prepare(
      'INSERT INTO budgets (category_id, month, amount_vnd) VALUES (?, ?, ?)',
    );
    const budgetMonths = monthRange('2025-01', '2026-12');
    const previousBudget = {};
    for (const category of CATEGORIES) {
      const categoryId = categoryIds[category.slug];
      for (const month of budgetMonths) {
        const key = `${category.slug}|${month}`;
        const spent = totals.get(`${categoryId}|${month}`) || 0;
        let amount;
        if (month === '2026-12') {
          amount = Math.round((previousBudget[category.slug] || BASE_BUDGET[category.slug]) * 1.03 / 10000) * 10000;
        } else if (spent > 0) {
          const factor = SPECIAL_BUDGET_FACTORS[key] ?? 0.86 + rng() * 0.26;
          amount = Math.max(300000, Math.round((spent * factor) / 10000) * 10000);
        } else {
          amount = BASE_BUDGET[category.slug];
        }
        previousBudget[category.slug] = amount;
        insertBudget.run(categoryId, month, amount);
      }
    }

    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

/* ------------------------------------------------------------------ */
/* CLI                                                                 */
/* ------------------------------------------------------------------ */

if (require.main === module) {
  const force = process.argv.includes('--force');
  const dataDir = path.join(__dirname, '..', 'data');
  const dbPath = path.join(dataDir, 'smartshopping.db');
  fs.mkdirSync(dataDir, { recursive: true });

  if (force) {
    for (const suffix of ['', '-wal', '-shm']) {
      const file = dbPath + suffix;
      if (fs.existsSync(file)) fs.rmSync(file);
    }
  }

  const db = new DatabaseSync(dbPath);
  createSchema(db);
  const existing = db.prepare('SELECT COUNT(*) AS count FROM purchases').get().count;
  if (existing > 0 && !force) {
    console.log(`Database already contains ${existing} purchases. Use --force to reseed.`);
  } else {
    if (existing > 0) {
      db.exec(`
        DELETE FROM purchase_items;
        DELETE FROM purchases;
        DELETE FROM budgets;
        DELETE FROM exchange_rates;
        DELETE FROM stores;
        DELETE FROM categories;
        DELETE FROM currencies;
      `);
    }
    seedDatabase(db);
    const count = db.prepare('SELECT COUNT(*) AS count FROM purchases').get().count;
    console.log(`Seeded ${count} purchases into ${dbPath}`);
  }
  db.close();
}

module.exports = { seedDatabase, CATEGORIES, CURRENCIES };
