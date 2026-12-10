#!/usr/bin/env bash
set -euo pipefail

# Export Supabase Postgres database and storage object keys OUTSIDE the repo.
# Usage: SUPABASE_DB_URL="postgresql://..." ./scripts/backup-supabase.sh

BACKUP_DIR="${BACKUP_DIR:-../unipyq-backups}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
mkdir -p "$BACKUP_DIR"

if [ -z "${SUPABASE_DB_URL:-}" ]; then
  echo "Error: Set SUPABASE_DB_URL before running this script."
  exit 1
fi

echo "Exporting database schema + data to $BACKUP_DIR/unipyq-$TIMESTAMP.sql.gz..."
pg_dump "$SUPABASE_DB_URL" --no-owner --no-acl | gzip > "$BACKUP_DIR/unipyq-$TIMESTAMP.sql.gz"

echo "Exporting list of storage keys from public.resources..."
psql "$SUPABASE_DB_URL" -Atc \
  "SELECT id || ',' || status || ',' || COALESCE(storage_provider,'') || ',' || COALESCE(storage_key,'') FROM public.resources ORDER BY created_at;" \
  > "$BACKUP_DIR/storage-keys-$TIMESTAMP.csv"

echo "Backup complete: $BACKUP_DIR"
