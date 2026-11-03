#!/usr/bin/env bash
set -euo pipefail

LOG_DIR="${NHATHO_LOG_DIR:-/opt/nha-tho-web/data/logs}"
SERVER_LOG="$LOG_DIR/server.jsonl"
ANOMALY_LOG="$LOG_DIR/anomalies.jsonl"
MODE="${1:-live}"

case "$MODE" in
  anomalies)
    echo "≡ƒÜ¿ ─Éang theo d├╡i trß╗▒c tiß║┐p Cß║únh b├ío Bß║Ñt th╞░ß╗¥ng ($ANOMALY_LOG)... (Nhß║Ñn Ctrl+C ─æß╗â tho├ít)"
    sudo tail -n 50 -f "$ANOMALY_LOG"
    ;;
  summary)
    echo "============================================================"
    echo " ≡ƒ¢í∩╕Å Tß╗öNG Hß╗óP GI├üM S├üT Bß║ñT TH╞»ß╗£NG ΓÇö NH├Ç THß╗£ ONLINE 3D"
    echo "============================================================"
    ANOMALY_COUNT=$(sudo wc -l < "$ANOMALY_LOG" 2>/dev/null || echo 0)
    SERVER_COUNT=$(sudo wc -l < "$SERVER_LOG" 2>/dev/null || echo 0)
    echo " ΓÇó Tß╗òng sß╗æ cß║únh b├ío bß║Ñt th╞░ß╗¥ng ─æ├ú ghi: $ANOMALY_COUNT"
    echo " ΓÇó Tß╗òng sß╗æ d├▓ng nhß║¡t k├╜ hß╗ç thß╗æng:      $SERVER_COUNT"
    echo "------------------------------------------------------------"
    echo " ≡ƒöÑ 15 Cß║únh b├ío Bß║Ñt th╞░ß╗¥ng gß║ºn nhß║Ñt:"
    sudo tail -n 15 "$ANOMALY_LOG" 2>/dev/null || true
    echo "============================================================"
    ;;
  *)
    echo "≡ƒô£ ─Éang theo d├╡i trß╗▒c tiß║┐p Nhß║¡t k├╜ Bß║úo mß║¡t & Bß║Ñt th╞░ß╗¥ng ($SERVER_LOG)... (Nhß║Ñn Ctrl+C ─æß╗â tho├ít)"
    sudo tail -n 40 -f "$SERVER_LOG"
    ;;
esac
