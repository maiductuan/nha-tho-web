# 🐳 Hướng Dẫn Deploy Bằng Docker — Nhà Thờ Online 3D

Hướng dẫn ngắn gọn để triển khai trọn bộ **Nhà Thờ Online 3D** (Node.js + PostgreSQL 16 + Redis 7) bằng **Docker Compose**.

---

## 1. Yêu cầu
- **Docker** và **Docker Compose v2** (`docker compose`)
- *(Tuỳ chọn)* **Node.js** nếu muốn chạy script tự sinh file `.env`

---

## 2. Các bước Deploy nhanh (3 bước)

### Bước 1: Tạo file cấu hình `.env`
**Cách A — Tự động sinh mật khẩu ngẫu nhiên (nếu máy có sẵn Node.js):**
```bash
npm run env:init
# hoặc: node src/config/env-config.js
```

**Cách B — Tạo từ file mẫu (nếu server chỉ cài Docker, không cài Node.js):**
```bash
cp .env.example .env
```
Sau đó mở file `.env` và đổi 3 giá trị `<CHANGE_ME_...>` thành mật khẩu của bạn:
- `POSTGRES_PASSWORD` (và mật khẩu tương ứng trong `DATABASE_URL`)
- `REDIS_PASSWORD` (và mật khẩu tương ứng trong `REDIS_URL`)
- `BROWSER_TOKEN_SECRET` (chuỗi ngẫu nhiên tối thiểu 32 ký tự)

### Bước 2: Khởi chạy toàn bộ dịch vụ bằng Docker Compose
```bash
docker compose up -d --build
```
*(Trên Windows có thể nhấp đúp trực tiếp vào file [`deploy/CHAY_WEB_DOCKER.bat`](../deploy/CHAY_WEB_DOCKER.bat) hoặc [`deploy/CHAY_WEB_LOCAL.bat`](../deploy/CHAY_WEB_LOCAL.bat)).*

### Bước 3: Kiểm tra hoạt động
- **Trang Nhà Thờ 3D:** `http://localhost:3889`
- **Trang Đăng nhập Admin:** `http://localhost:3889/admin/login`
- **Bảng Điều khiển Admin:** `http://localhost:3889/admin`
- **Kiểm tra Healthcheck:** `http://localhost:3889/api/health`

---

## 3. Tài khoản đăng nhập Admin mặc định

Truy cập trang Quản trị tại `http://localhost:3889/admin/login` với thông tin mặc định:
- **Tài khoản (Email):** `admin@gmail.com`
- **Mật khẩu:** `123456789`

*(Sau khi đăng nhập, bạn có thể đổi tên tài khoản và mật khẩu trực tiếp trong trang Quản trị `/admin` hoặc chỉnh sửa `ADMIN_USERNAME` / `ADMIN_PASSWORD` trong file `.env`).*

---

## 4. Deploy bản Production có kèm Caddy (Reverse Proxy / HTTPS)

Nếu deploy lên VPS/Server mở cổng `80`/`443` qua Caddy, sử dụng file [`deploy/docker-compose.prod.yml`](../deploy/docker-compose.prod.yml) (hoặc chạy [`deploy/DEPLOY_LEN_CLOUD.bat`](../deploy/DEPLOY_LEN_CLOUD.bat)):

```bash
# Copy cấu hình Caddy mặc định (chạy cổng 80)
cp deploy/Caddyfile.default Caddyfile

# Khởi chạy stack Production (Postgres + Redis + Web 3D + Caddy)
docker compose -f deploy/docker-compose.prod.yml up -d --build
```
Nếu có tên miền riêng (ví dụ `nhatho.example.com`), sửa file `Caddyfile` thành:
```caddyfile
nhatho.example.com, www.nhatho.example.com {
	encode zstd gzip
	request_body {
		max_size 50MB
	}
	reverse_proxy nha-tho-web:3889
}
```
Rồi reload lại Caddy:
```bash
docker compose -f deploy/docker-compose.prod.yml restart caddy
```

---

## 5. Các lệnh quản lý Docker thường dùng

```bash
# Xem trạng thái các container
docker compose ps

# Xem log trực tiếp của toàn bộ hệ thống (hoặc riêng web: docker compose logs -f nha-tho-web)
docker compose logs -f

# Cập nhật code mới và build lại container
docker compose up -d --build --remove-orphans

# Dừng hệ thống (vẫn giữ nguyên dữ liệu DB trong volume pgdata & redisdata)
docker compose down
```
