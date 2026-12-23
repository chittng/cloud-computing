#!/usr/bin/env bash
set -euo pipefail
umask 077

usage() {
  echo "Usage: $0 backup | {restore|verify} <backup.sql.gz>" >&2
  exit 2
}

action=${1:-}
case "$action" in
  backup) [[ $# == 1 ]] || usage ;;
  restore|verify)
    [[ $# == 2 && -s "$2" ]] || usage
    archive=$2
    [[ "$archive" == /* ]] || archive="$PWD/$archive"
    ;;
  *) usage ;;
esac

cd "$(dirname "$0")/.."
mkdir -p backups
tmp=$(mktemp backups/.mysql-XXXXXXXX)
cleanup_project=
cleanup() {
  rm -f "$tmp" "$tmp.expected"
  if [[ -n "$cleanup_project" ]]; then
    docker compose -f compose.yaml -p "$cleanup_project" down --volumes
  fi
}
trap cleanup EXIT

# Sort rows and omit timestamps for a reproducible export.
dump_database() {
  docker compose -f compose.yaml "$@" exec -T database sh -ec '
    export MYSQL_PWD="$MYSQL_PASSWORD"
    exec mysqldump --user="$MYSQL_USER" --single-transaction --quick \
      --no-tablespaces --set-gtid-purged=OFF --skip-add-drop-table --skip-add-locks \
      --skip-comments --order-by-primary --hex-blob --default-character-set=utf8mb4 \
      "$MYSQL_DATABASE"
  '
}

# MySQL can spell out the charset implied by a column's collation after import.
# Only normalize column definitions. INSERT statements must match byte for byte.
normalize_schema() {
  LC_ALL=C sed -E 's/^(  `[^`]+` [^ ]+) CHARACTER SET utf8mb4 COLLATE utf8mb4_/\1 COLLATE utf8mb4_/'
}

if [[ "$action" == backup ]]; then
  dump_database | gzip -n > "$tmp"
  gzip -t "$tmp"
  archive="backups/mysql-$(date -u +%Y%m%dT%H%M%SZ)-${tmp##*-}.sql.gz"
  mv "$tmp" "$archive"
  printf '%s\n' "$archive"
  exit 0
fi

# Check the archive before creating any Docker resources.
gzip -dc < "$archive" > "$tmp"
[[ -s "$tmp" ]] || { echo "Empty SQL dump" >&2; exit 1; }

project="cc-restore-$(date -u +%Y%m%d%H%M%S)-$$"
if docker volume inspect "${project}_mysql_data" >/dev/null 2>&1; then
  echo "Refusing to reuse a database volume" >&2
  exit 1
fi
cleanup_project=$project
target=(docker compose -f compose.yaml -p "$project")
MYSQL_PORT=0 "${target[@]}" up -d --wait --wait-timeout 180 database
"${target[@]}" exec -T database sh -ec '
  export MYSQL_PWD="$MYSQL_PASSWORD"
  exec mysql --binary-mode --default-character-set=utf8mb4 --user="$MYSQL_USER" "$MYSQL_DATABASE"
' < "$tmp"

normalize_schema < "$tmp" > "$tmp.expected"
if ! dump_database -p "$project" | normalize_schema | cmp -s "$tmp.expected" -; then
  echo "Restored SQL does not match the backup" >&2
  exit 1
fi
echo "Verified: the restored SQL matches the backup."
"${target[@]}" exec -T database sh -ec '
  MYSQL_PWD="$MYSQL_PASSWORD" mysql --user="$MYSQL_USER" "$MYSQL_DATABASE" --execute="
    SELECT COUNT(*) AS users_count FROM users;
    SELECT COUNT(*) AS tasks_count FROM tasks;
    SELECT COUNT(*) AS migrations_count FROM migrations;"
'
if [[ "$action" == restore ]]; then
  cleanup_project=
  echo "Restored project: $project"
  "${target[@]}" port database 3306
fi
