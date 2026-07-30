# 🍜 Phần mềm quản lý nhà hàng

Phần mềm quản lý nhà hàng ăn: tạo đơn, in hóa đơn cho khách, đồng bộ dữ liệu realtime giữa nhiều thiết bị, phân quyền **chủ nhà hàng** và **thu ngân**. Chạy được dạng **web app** (trình duyệt) và **app cài trên máy tính** (Electron).

## Kiến trúc

```
┌─────────────┐   ┌──────────────┐
│ Desktop app │   │   Web app    │   ← cùng một giao diện React
│  (Electron) │   │ (trình duyệt) │
└──────┬──────┘   └──────┬───────┘
       │  HTTP + WebSocket │
       └────────┬──────────┘
         ┌──────▼──────┐
         │   Server    │  Node.js + Fastify + Socket.IO
         └──────┬──────┘
         ┌──────▼──────┐
         │   SQLite    │
         └─────────────┘
```

Mọi thiết bị kết nối tới một server trung tâm. Khi có thay đổi (đơn mới, bàn đổi trạng thái, sửa thực đơn…), server phát sự kiện qua Socket.IO và **mọi thiết bị tự cập nhật ngay lập tức** — đây là cơ chế đồng bộ dữ liệu.

| Thư mục | Nội dung |
|---|---|
| `server/` | API + realtime + database (Fastify, Drizzle ORM, SQLite, Socket.IO) |
| `web/` | Giao diện React (Vite) — POS, sơ đồ bàn, thực đơn, nhân viên, báo cáo |
| `desktop/` | Vỏ Electron: cài đặt trên máy tính, in hóa đơn im lặng ra máy in nhiệt |
| `shared/` | Types + hằng số dùng chung |

## Tính năng

- **Bán hàng (POS)**: chọn món theo danh mục, tìm kiếm, ghi chú món, chọn bàn hoặc mang về, giảm giá, thanh toán
- **In hóa đơn khổ 80mm**: qua hộp thoại in của trình duyệt, hoặc **in im lặng** ra máy in nhiệt trên desktop app; in lại đơn đã thanh toán
- **Sơ đồ bàn**: trạng thái trống/đang phục vụ realtime, bấm vào bàn để mở/tiếp tục đơn
- **Phân quyền**:
  - *Thu ngân*: bán hàng, sơ đồ bàn, đơn hàng
  - *Chủ nhà hàng*: tất cả + quản lý thực đơn, quản lý nhân viên, báo cáo doanh thu
- **Báo cáo**: doanh thu theo ngày, số đơn, món bán chạy

## Chạy phát triển (dev)

Yêu cầu: Node.js ≥ 20.

```bash
npm install
npm run dev
```

- Server: http://localhost:3000
- Web (hot reload): http://localhost:5173

**Tài khoản mặc định**: `admin` / `admin123` (chủ nhà hàng — hãy đổi mật khẩu sau khi đăng nhập). Dữ liệu mẫu (món ăn, 6 bàn) được tạo sẵn ở lần chạy đầu.

Chạy test API:

```bash
npm test
```

## Triển khai server (production)

```bash
npm install
npm run build          # build web + typecheck server
JWT_SECRET=chuoi-bi-mat-dai npm start
```

Server phục vụ luôn bản build của web app tại cổng 3000 — chỉ cần một tiến trình duy nhất. Các thiết bị trong quán truy cập `http://<địa-chỉ-máy-chủ>:3000` bằng trình duyệt hoặc desktop app.

Biến môi trường:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `PORT` | `3000` | Cổng server |
| `DB_PATH` | `server/data/restaurant.db` | File SQLite |
| `JWT_SECRET` | (dev secret) | **Bắt buộc đặt khi production** |
| `TZ_OFFSET_HOURS` | `7` | Múi giờ nhà hàng (VN = 7) |

Có thể chạy trên VPS/cloud (truy cập từ mọi nơi) hoặc một máy tính trong quán (mạng LAN).

## Desktop app (Electron)

```bash
cd desktop
npm install
npm start              # chạy thử
npm run dist:win       # đóng gói installer Windows (chạy trên Windows)
npm run dist:mac       # đóng gói macOS (chạy trên macOS)
```

Lần chạy đầu, app hỏi **địa chỉ server** và **máy in hóa đơn**:

- Chọn máy in → mỗi lần bấm "Thanh toán & In" hóa đơn được in **im lặng**, không hiện hộp thoại — phù hợp máy in nhiệt 80mm.
- Không chọn → dùng hộp thoại in của hệ điều hành.

Mở lại phần cài đặt qua menu **Ứng dụng → Cài đặt (server & máy in)**.

## Ghi chú kỹ thuật

- Giá món được **snapshot** vào từng đơn — sửa giá trong thực đơn không làm sai đơn cũ.
- Món đã từng nằm trong đơn sẽ được **ẩn** thay vì xóa để giữ lịch sử.
- Mỗi bàn chỉ có tối đa một đơn đang mở; thanh toán/hủy đơn tự trả bàn về trạng thái trống.
- Chưa hỗ trợ chế độ offline (cần kết nối tới server để hoạt động).
