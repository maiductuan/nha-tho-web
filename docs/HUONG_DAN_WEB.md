# ⛪ Nhà Thờ Online 3D — Phiên Bản Web Nhiều Người Chơi (PostgreSQL + Redis Cache)

Phiên bản Web độc lập chạy ở cổng **`3889`**. Người dùng chỉ cần mở trình duyệt trên máy tính hoặc điện thoại, **nhập Tên + chọn Giới tính (Nam / Nữ)** là có thể bước vào Nhà Thờ 3D, tự do đi lại, trò chuyện cầu nguyện, xưng tội ẩn danh tại Tòa Giải Tội, chia sẻ việc lành tại Nhà Sinh Hoạt Giáo Xứ và ghi danh **Bảng Công Ích 2 bên (chuyển khoản / quét mã QR)**.

## 📁 Cấu trúc thư mục chuẩn Production ("Code Small")
- **`server.js`**: Entrypoint khởi chạy HTTP & Socket.IO server.
- **`src/`**: Toàn bộ mã nguồn Backend được chia module rõ ràng:
  - `src/config/`: Cấu hình môi trường (`env-config.js`), hằng số server, dữ liệu Phụng vụ, Tòa Giải Tội, Giáo dân AI, danh mục Thánh Ca.
  - `src/utils/`: Tiện ích sinh số ngẫu nhiên CSPRNG (`random.js`) và kiểm định an toàn đường dẫn (`path-security.js`).
  - `src/infra/`: Hạ tầng kết nối cơ sở dữ liệu PostgreSQL/SQLite (`src/infra/db/`), Redis Cache & Rate-Limit (`src/infra/redis/`), và Nhật ký & Giám sát bất thường (`src/infra/logger/`).
  - `src/services/`: Nghiệp vụ cốt lõi gồm Xác thực Admin (`auth/`), Tổng hợp giọng đọc TTS & Hợp xướng (`tts/`), Phụng vụ Thánh Lễ (`liturgy/`), Tòa Giải Tội (`confessional/`), và Giáo dân AI (`ai-parishioners/`).
  - `src/http/`: Middleware bảo mật, nén phản hồi, kiểm định dữ liệu và các REST API controller (`src/http/routes/`).
  - `src/realtime/`: Quản lý phòng 3D, hàng đợi, đồng bộ chuyển động 12.5 Hz và các kênh Socket.IO.
- **`public/`**: Giao diện 3D Web Frontend (ES Modules):
  - `public/js/config/`: Cấu hình kiến trúc nhà thờ, nhân vật, âm thanh, camera và nhiệm vụ.
  - `public/js/core/`: Nhân xử lý 3D Scene, vật lý di chuyển, điều khiển bàn phím/joystick, đồng bộ người chơi.
  - `public/js/cathedral/`: 14 module kiến trúc Vương Cung Thánh Đường Gothic, Quảng trường, Hang Đá và Nhà Sinh Hoạt Giáo Xứ.
  - `public/js/entities/`: Mô hình và chuyển động Linh mục, Thầy đọc sách, Giáo dân.
  - `public/js/textures/`: Bộ sinh chất liệu và tranh kính màu 2D Canvas.
  - `public/js/audio/`: Hệ thống âm thanh vòm nhà thờ, đàn đại phong cầm, chuông tháp và giọng đọc TTS.
  - `public/js/ui/`: Các bảng giao diện tương tác, Phụng vụ, Tòa Giải Tội, Phòng Chat và Bảng Công Ích.
- **`admin_views/`**: Giao diện Quản trị viên (`/admin`) chia nhỏ thành các ES Module trong `admin_views/modules/` và `admin_views/config/`.
- **`deploy/`**: Các kịch bản khởi chạy và triển khai (`CHAY_WEB_LOCAL.bat`, `CHAY_WEB_DOCKER.bat`, `DEPLOY_LEN_CLOUD.bat`, `deploy-gcp.ps1`, `remote-deploy.sh`, `watch-anomalies.sh`, `docker-compose.prod.yml`, `Caddyfile.default`).
- **`docs/`**: Tài liệu hướng dẫn sử dụng và vận hành (`GUIDELINE.md`, `HUONG_DAN_WEB.md`).

## 🔗 Đường dẫn truy cập
- **Trang Nhà Thờ Web 3D (Dành cho người dùng):** http://localhost:3889
- **Đăng Nhập Quản Trị Admin:** http://localhost:3889/admin/login
- **Bảng Điều Khiển Admin Web (Yêu cầu đăng nhập):** http://localhost:3889/admin
- **Healthcheck API (PostgreSQL + Redis Stats):** http://localhost:3889/api/health

## 🐘 Kiến trúc Cơ Sở Dữ Liệu PostgreSQL & ⚡ Redis Cache
- **PostgreSQL 16 (`src/infra/db/`)**: Lưu trữ bền vững toàn bộ dữ liệu (`app_settings`, `admin_users`, `admin_sessions`, `web_chat_messages`, `web_donations`, `web_confessions`, `web_traffic_metrics`, `web_good_deeds`).
- **Redis 7 Cache & Rate-Limit (`src/infra/redis/`)**: Cache dữ liệu đọc nóng, L1 Binary Audio Cache cho giọng đọc Neural TTS (`tts:mp3:*`), và giới hạn tốc độ phân tán qua Lua script (`EVAL`).
- **Cấu hình linh hoạt qua `.env`** (chạy `npm run env:init` hoặc `node src/config/env-config.js` để tự động khởi tạo khóa CSPRNG an toàn nếu chưa có `.env`).

## 🐳 Lệnh chạy nhanh
```powershell
# Tự động tạo/bổ sung mật khẩu ngẫu nhiên an toàn vào .env (nếu chưa có)
npm run env:init

# Khởi động trọn bộ bằng Docker Compose (PostgreSQL + Redis + Web 3D cổng 3889)
docker compose up -d --build

# Hoặc chạy trực tiếp bằng script trong thư mục deploy/
.\deploy\CHAY_WEB_LOCAL.bat
.\deploy\CHAY_WEB_DOCKER.bat
```
