#!/usr/bin/env bash
set -euo pipefail

LOG_DIR="${NHATHO_LOG_DIR:-/opt/nha-tho-web/data/logs}"
SERVER_LOG="$LOG_DIR/server.jsonl"
ANOMALY_LOG="$LOG_DIR/anomalies.jsonl"
MODE="${1:-live}"

case "$MODE" in
  anomalies)
    echo "🚨 Đang theo dõi trực tiếp Cảnh báo Bất thường ($ANOMALY_LOG)... (Nhấn Ctrl+C để thoát)"
    sudo tail -n 50 -f "$ANOMALY_LOG"
    ;;
  summary)
    echo "============================================================"
    echo " 🛡️ TỔNG HỢP GIÁM SÁT BẤT THƯỜNG — NHÀ THỜ ONLINE 3D"
    echo "============================================================"
    ANOMALY_COUNT=$(sudo wc -l < "$ANOMALY_LOG" 2>/dev/null || echo 0)
    SERVER_COUNT=$(sudo wc -l < "$SERVER_LOG" 2>/dev/null || echo 0)
    echo " • Tổng số cảnh báo bất thường đã ghi: $ANOMALY_COUNT"
    echo " • Tổng số dòng nhật ký hệ thống:      $SERVER_COUNT"
    echo "------------------------------------------------------------"
    echo " 🔥 15 Cảnh báo Bất thường gần nhất:"
    sudo tail -n 15 "$ANOMALY_LOG" 2>/dev/null || true
    echo "============================================================"
    ;;
  *)
    echo "📜 Đang theo dõi trực tiếp Nhật ký Bảo mật & Bất thường ($SERVER_LOG)... (Nhấn Ctrl+C để thoát)"
    sudo tail -n 40 -f "$SERVER_LOG"
    ;;
esac
