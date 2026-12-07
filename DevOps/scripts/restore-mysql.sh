#!/usr/bin/env bash
# Khôi phục từ file .sql.gz — GHI ĐÈ dữ liệu hiện có. Diễn tập restore mỗi sprint (runbook mục 4).
#   DB_HOST=... DB_USER=... DB_PASSWORD=... DB_NAME=... ./DevOps/scripts/restore-mysql.sh backups/chosom-....sql.gz
set -euo pipefail
FILE="${1:?Cần đường dẫn file .sql.gz}"
read -r -p "Khôi phục $FILE vào ${DB_NAME:-chosom}@${DB_HOST:-127.0.0.1}? Gõ 'yes' để tiếp tục: " ok
[[ "$ok" == "yes" ]] || { echo "Đã hủy."; exit 1; }
gunzip -c "$FILE" | mysql -h "${DB_HOST:-127.0.0.1}" -P "${DB_PORT:-3306}" -u "${DB_USER:-chosom}" -p"${DB_PASSWORD:-chosom}" "${DB_NAME:-chosom}"
echo "Đã khôi phục. Kiểm tra: curl \$API/health/ready"
