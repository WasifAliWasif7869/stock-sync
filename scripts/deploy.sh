#!/usr/bin/env bash
#
# Pulls, installs, migrates, builds and restarts. Run on the server:
#   ./scripts/deploy.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."

ARCHIVE="${1:-}"

if [[ -n "$ARCHIVE" ]]; then
  ARCHIVE=$(realpath "$ARCHIVE")
else
  echo "==> Fetching latest code"
  git pull --ff-only
fi

LOCK_STAMP=node_modules/.deploy-lock-sha256
LOCK_SHA=$(sha256sum package-lock.json | cut -d' ' -f1)

if [[ -z "$ARCHIVE" || ! -f "$LOCK_STAMP" || "$(cat "$LOCK_STAMP")" != "$LOCK_SHA" ]]; then
  echo "==> Installing dependencies"
  npm ci
  echo "$LOCK_SHA" > "$LOCK_STAMP"
else
  echo "==> Dependencies unchanged"
fi

echo "==> Applying database migrations"
npx prisma migrate deploy

if [[ -n "$ARCHIVE" ]]; then
  echo "==> Installing build from $ARCHIVE"
  npx prisma generate
  rm -rf .next.new .next.old
  mkdir .next.new
  tar -xzf "$ARCHIVE" -C .next.new --strip-components=1
  if [[ -d .next/cache ]]; then
    mv .next/cache .next.new/cache
  fi
  if [[ -d .next ]]; then
    mv .next .next.old
  fi
  mv .next.new .next
else
  echo "==> Building"
  npm run build
fi

if systemctl list-unit-files 2>/dev/null | grep -q '^stocksync.service'; then
  echo "==> Restarting service"
  sudo systemctl restart stocksync
  sleep 2
  systemctl --no-pager --lines=0 status stocksync || true
else
  echo "==> No stocksync.service found; start it yourself with: npm run start"
fi

rm -rf .next.old

echo "==> Done"
