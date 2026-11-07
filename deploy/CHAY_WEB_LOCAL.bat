@echo off
chcp 65001 >nul
echo ============================================================
echo   ⛪ KHOI DONG NHA THO ONLINE 3D (NODE LOCAL + POSTGRES + REDIS)
echo ============================================================
cd /d "%~dp0.."
if not exist "node_modules" (
  echo Dang cai dat thu vien Node.js...
  call npm install
)
node src/config/env-config.js
docker info >nul 2>&1
if %ERRORLEVEL% EQU 0 (
  echo Dang khoi dong container PostgreSQL 16 va Redis 7...
  docker compose up -d postgres redis
) else (
  echo [Luu y] Docker Desktop chua bat - su dung DATABASE_URL va REDIS_URL tu file .env
)
echo ▶ Trang Nha Tho Web 3D: http://localhost:3889
echo ▶ Bang Dieu Khien Web:  http://localhost:3889/admin
node --no-warnings=ExperimentalWarning server.js
pause
