#!/usr/bin/env bash
#
# Snapshots the production database into backups/ and, with --restore-local,
# also snapshots the local database and rebuilds it from that fresh prod dump
# so migrations can be rehearsed against real data without touching prod.
#
#   ./scripts/backup-prod.sh                  # prod dump only
#   ./scripts/backup-prod.sh --restore-local  # prod dump + local snapshot + local rebuild
#
# The production connection string is read from PROD_DIRECT_URL, or, when that
# is unset, from the (commented-out) Supabase DIRECT_URL line in .env. The local
# target is whatever DATABASE_URL in .env points at. Nothing is ever written to
# production: pg_dump only reads.
#
set -euo pipefail

cd "$(dirname "$0")/.."

STAMP=$(date +%Y%m%d-%H%M%S)
mkdir -p backups

PROD_URL="${PROD_DIRECT_URL:-}"
if [ -z "$PROD_URL" ]; then
  PROD_URL=$(grep -E '^#? *DIRECT_URL=.*supabase' .env | head -1 \
    | sed -E 's/^#? *DIRECT_URL=//; s/^"//; s/"$//')
fi
if [ -z "$PROD_URL" ]; then
  echo "No production DIRECT_URL found. Set PROD_DIRECT_URL or keep the Supabase line in .env." >&2
  exit 1
fi

LOCAL_URL=$(grep -E '^DATABASE_URL=' .env | head -1 | sed -E 's/^DATABASE_URL=//; s/^"//; s/"$//; s/\?.*$//')

mask() { sed -E 's#(://[^:/]+:)[^@]+@#\1••••@#' <<<"$1"; }

echo "==> Production : $(mask "$PROD_URL")"
echo "==> Local      : $(mask "$LOCAL_URL")"

PROD_FILE="backups/$STAMP-PROD-public.sql"
echo "==> Dumping production to $PROD_FILE"
pg_dump "$PROD_URL" --no-owner --no-acl -n public > "$PROD_FILE"
echo "    $(wc -c <"$PROD_FILE" | tr -d ' ') bytes, $(grep -c '^COPY ' "$PROD_FILE") tables"

if [ "${1:-}" != "--restore-local" ]; then
  echo "==> Done (production dump only)."
  exit 0
fi

LOCAL_DB=$(sed -E 's#.*/([^/?]+)$#\1#' <<<"$LOCAL_URL")
LOCAL_ADMIN_URL=$(sed -E "s#/$LOCAL_DB\$#/postgres#" <<<"$LOCAL_URL")

LOCAL_FILE="backups/$STAMP-LOCAL-public.sql"
if psql "$LOCAL_URL" -Atc 'select 1' >/dev/null 2>&1; then
  echo "==> Snapshotting local $LOCAL_DB to $LOCAL_FILE"
  pg_dump "$LOCAL_URL" --no-owner --no-acl -n public > "$LOCAL_FILE"
  echo "    $(wc -c <"$LOCAL_FILE" | tr -d ' ') bytes"
else
  echo "==> Local database $LOCAL_DB does not exist yet; nothing to snapshot"
fi

echo "==> Rebuilding local $LOCAL_DB from the production dump"
psql "$LOCAL_ADMIN_URL" -v ON_ERROR_STOP=1 -q \
  -c "DROP DATABASE IF EXISTS \"$LOCAL_DB\" WITH (FORCE);" \
  -c "CREATE DATABASE \"$LOCAL_DB\";"
psql "$LOCAL_URL" -v ON_ERROR_STOP=1 -q -c 'DROP SCHEMA public CASCADE;'
psql "$LOCAL_URL" -v ON_ERROR_STOP=1 -q -f "$PROD_FILE" >/dev/null

echo "==> Local $LOCAL_DB now mirrors production as of $STAMP"
psql "$LOCAL_URL" -Atc "select 'users', count(*) from \"User\" union all select 'products', count(*) from \"Product\" union all select 'sales', count(*) from \"Sale\" union all select 'migrations', count(*) from _prisma_migrations;"
