@echo off
chcp 65001 >nul
echo ============================================================
echo   ⛪ DANG KHOI DONG DOCKER: NHA THO ONLINE 3D + POSTGRES + REDIS
echo ============================================================
cd /d "%~dp0.."
where node >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  node src/config/env-config.js
)
docker compose up -d --build
echo.
echo ✅ Da chay ngam tren Docker (Web 3D: 3889 + PostgreSQL 16 + Redis 7)!
echo ▶ Trang Nha Tho Web 3D: http://localhost:3889
echo ▶ Bang Dieu Khien Web:  http://localhost:3889/admin
echo ▶ Kiem tra Health DB:   http://localhost:3889/api/health
echo ============================================================
pause
