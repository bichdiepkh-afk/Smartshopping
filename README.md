# smart-shopping

Ứng dụng web quản lý mua sắm thông minh (SPA, vanilla JS + Node static/AI proxy).

## Chạy local

```powershell
cd D:\opencode_data
node server.js
```

Mở http://localhost:4173

Hoặc `npm start`.

## Cấu hình AI

Trợ lý AI gọi model thật qua proxy `POST /api/ai` (server-side, key không lộ ra client).
Tạo file `.env` ở thư mục gốc:

```
AI_API_KEY=your_key_here
AI_MODEL=gpt-4o-mini
AI_BASE_URL=https://api.openai.com/v1
```

Kiểm tra trạng thái: `GET /api/ai/status`.

## Tính năng

- Dashboard, Danh sách mua sắm, Ngân sách, So sánh giá, Sản phẩm, Thống kê, Lịch sử mua sắm, Trợ lý AI, Cài đặt
- 12 loại tiền tệ (lưu kèm tỷ giá gốc, không sửa giao dịch cũ)
- 9 ngôn ngữ (vi, en, ja, ko, zh, fr, es, de, th), fallback tiếng Anh
- Dữ liệu lưu cục bộ (localStorage), có export/import

## Cấu trúc

```
index.html            # SPA shell
server.js             # static server + /api/rates + /api/ai
assets/css/           # design tokens, layout, components, pages
assets/js/app.js      # SPA shell: sidebar, header, điều hướng
assets/js/i18n.js     # đa ngôn ngữ
assets/js/money.js    # tiền tệ, quy đổi, định dạng
assets/js/store.js    # state + persistence
assets/js/pages/      # 9 trang
```
