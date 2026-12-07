#!/usr/bin/env bash
# Sao lưu MySQL (Aiven hoặc local) ra file .sql.gz có ngày giờ. Dùng trong GitHub Action backup.yml hoặc chạy tay.
#   DB_HOST=... DB_PORT=... DB_USER=... DB_PASSWORD=... DB_NAME=... ./DevOps/scripts/backup-mysql.sh [thư-mục-đích]
set -euo pipefail
OUT_DIR="${1:-backups}"
mkdir -p "$OUT_DIR"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
FILE="$OUT_DIR/${DB_NAME:-chosom}-$STAMP.sql.gz"
SSL_ARGS=()
[[ -n "${DB_SSL_CA:-}" ]] && SSL_ARGS=(--ssl-ca="$DB_SSL_CA")
mysqldump -h "${DB_HOST:-127.0.0.1}" -P "${DB_PORT:-3306}" -u "${DB_USER:-chosom}" -p"${DB_PASSWORD:-chosom}" "${SSL_ARGS[@]}" \
  --single-transaction --routines --triggers --set-gtid-purged=OFF --no-tablespaces "${DB_NAME:-chosom}" | gzip > "$FILE"
echo "Đã sao lưu: $FILE ($(du -h "$FILE" | cut -f1))"
# giữ 14 bản gần nhất
ls -1t "$OUT_DIR"/*.sql.gz 2>/dev/null | tail -n +15 | xargs -r rm --
