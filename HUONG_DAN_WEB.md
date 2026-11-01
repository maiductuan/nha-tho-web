# ⛪ Nhà Thờ Online 3D — Phiên Bản Web Nhiều Người Chơi (PostgreSQL + Redis Cache)

Phiên bản Web độc lập hoàn toàn với bản TikTok LIVE (`3888`), chạy riêng ở cổng **`3889`**. Người dùng chỉ cần mở trình duyệt trên máy tính hoặc điện thoại, **nhập Tên + chọn Giới tính (Nam / Nữ)** là có thể bước vào Nhà Thờ 3D, tự do đi lại, trò chuyện cầu nguyện và ghi danh **Bảng Công Ích 2 bên (chuyển khoản / quét mã QR)**.

## 🔗 Đường dẫn truy cập
- **Trang Nhà Thờ Web 3D (Dành cho người dùng):** http://localhost:3889
- **Đăng Nhập Quản Trị Admin:** http://localhost:3889/admin/login
- **Bảng Điều Khiển Admin Web (Yêu cầu đăng nhập):** http://localhost:3889/admin
- **Healthcheck API (PostgreSQL + Redis Stats):** http://localhost:3889/api/health

## 🐘 Kiến trúc Cơ Sở Dữ Liệu PostgreSQL & ⚡ Redis Cache
- **PostgreSQL 16 (`db.js`)**: Lưu trữ bền vững toàn bộ dữ liệu:
  - `app_settings` (`JSONB` cấu hình Nhà Thờ, Thánh Lễ, Ngân hàng VietQR / ảnh QR riêng)
  - `admin_users` & `admin_sessions` (Tài khoản và phiên đăng nhập Quản trị viên)
  - `web_chat_messages` (Lịch sử chat & thắp nến cầu nguyện, tìm kiếm nhanh với `ILIKE`)
  - `web_donations` (Bảng Công Ích ở 2 bên 3D + 2D, trạng thái duyệt & mã chuyển khoản)
- **Tự động chuyển dữ liệu từ SQLite cũ**: Trong lần khởi chạy đầu tiên trên PostgreSQL, nếu phát hiện file `data/web_church.sqlite` cũ, hệ thống tự động di chuyển toàn bộ Cấu hình, Tài khoản Admin, Lịch sử Chat và Bảng Công Ích sang PostgreSQL trong một transaction an toàn và đồng bộ sequence ID.
- **Redis 7 Cache & Rate-Limit (`redis_cache.js`)**:
  - **Cache dữ liệu đọc nóng + tự động xóa cache (invalidation) khi ghi**: Cấu hình hệ thống (`settings:*`), Bảng Công Ích 2 bên (`donations:public:*`, `donations:pending_count`), tin nhắn gần nhất (`chats:recent:*`), phiên đăng nhập Admin (`admin:session:*`), danh sách Thánh Ca (`music:playlist`), và **L1 Binary Audio Cache** cho giọng đọc Neural TTS (`tts:mp3:*`).
  - **Distributed Rate-Limit & Anti-Spam**: Giới hạn tốc độ đăng nhập Admin và chống spam gửi yêu cầu Công Ích theo IP qua Redis (`NX` + `PX` / `INCR`), tự động fallback mượt mà về bộ nhớ trong nếu Redis tạm thời ngắt kết nối.
- **Cấu hình linh hoạt qua `.env`** (xem mẫu trong `.env.example`, chạy `node ensure_env.js` để tự động khởi tạo khóa CSPRNG an toàn nếu chưa có `.env`):
  - `DATABASE_URL=postgresql://nhatho:<POSTGRES_PASSWORD>@127.0.0.1:5438/nha_tho_web` (cổng host riêng `5438` tránh trùng cổng `5432`)
  - `REDIS_URL=redis://:<REDIS_PASSWORD>@127.0.0.1:6388` (cổng host riêng `6388` tránh trùng cổng `6379`)
  - `REDIS_KEY_PREFIX=nhatho:`
  - `BROWSER_TOKEN_SECRET=<64_HEX_CSPRNG>`

## 🔐 Bảo mật Quản Trị (Admin Auth)
- Toàn bộ giao diện `/admin`, REST API quản trị (`/api/settings`, `/api/chats`, `/api/donations`, `/api/music`, `/api/admin/*`) và kênh Socket.IO `admin:*` đều bắt buộc xác thực quyền Admin + CSRF token.
- Trong lần khởi chạy đầu tiên nếu chưa cấu hình `ADMIN_PASSWORD` (tối thiểu 10 ký tự), hệ thống tự sinh mật khẩu ngẫu nhiên an toàn (CSPRNG) và lưu tại `data/.secrets/initial_admin_password.txt` (`chmod 600`).
- Hỗ trợ cấu hình qua biến môi trường: `ADMIN_USERNAME`, `ADMIN_PASSWORD`, `ADMIN_FORCE_RESET=1`, `DOMAIN_NAME`, `REQUIRE_HTTPS_ADMIN=1`, `ALLOW_HTTP_ADMIN=1`, và `ADMIN_API_KEY` (tối thiểu 16 ký tự cho gọi API tự động qua header `Authorization: Bearer <token>` hoặc `X-Admin-Token`).

## 🎮 Điều khiển trong Nhà Thờ 3D
- **Trên Máy Tính (PC / Laptop):**
  - `W A S D` hoặc `Phím Mũi Tên`: Điều khiển nhân vật đi lại tự do trong nhà thờ.
  - `Kéo chuột trái/phải`: Xoay góc nhìn camera 360° quanh nhân vật (`Con lăn chuột` để phóng to / thu nhỏ).
  - `Phím E`: Ngồi vào hàng ghế gần nhất hoặc Quỳ tại bục cầu nguyện (bấm `W A S D` để tự động đứng dậy đi tiếp).
  - `Phím F`: Thắp một ngọn nến cầu nguyện trên giá nến Cung Thánh.
  - `Phím G` (hoặc click trực tiếp vào **Bảng Công Ích 3D ở 2 bên**): Mở hộp thoại Công Ích & Quét Mã QR chuyển khoản kèm lời nhắn.
  - `Phím Enter`: Mở nhanh ô nhập Chat cầu nguyện.
- **Trên Điện Thoại / Máy Tính Bảng:**
  - **Cần gạt Joystick ảo** (góc dưới bên trái): Di chuyển nhân vật 360°.
  - **Vuốt màn hình 3D**: Xoay góc nhìn camera.
  - **Thanh nút tương tác**: `🪑 Ngồi ghế`, `🧎 Quỳ cầu nguyện`, `🕯️ Thắp nến`, `🙏 Chắp tay`, `💛 Công ích QR` & nút `💬 Phòng Chat`.

## 🐳 Lệnh chạy Docker Compose (PostgreSQL 16 + Redis 7 + Web 3D)
```powershell
# Tự động tạo/bổ sung mật khẩu ngẫu nhiên an toàn vào .env (nếu chưa có)
node ensure_env.js

# Khởi động trọn bộ (PostgreSQL + Redis + Web 3D cổng 3889)
docker compose up -d --build

# Hoặc chỉ bật PostgreSQL + Redis trên Docker để chạy code Node local (npm run dev)
docker compose up -d postgres redis
npm start

# Xem log
docker compose logs -f

# Tắt các container (giữ nguyên dữ liệu trong volume pgdata & redisdata)
docker compose down
```
