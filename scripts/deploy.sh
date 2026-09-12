#!/usr/bin/env bash
#
# Pulls, installs, migrates, builds and restarts. Run on the server:
#   ./scripts/deploy.sh
#
set -euo pipefail

cd "$(dirname "$0")/.."

echo "==> Fetching latest code"
git pull --ff-only

echo "==> Installing dependencies"
npm ci

echo "==> Applying database migrations"
npx prisma migrate deploy

echo "==> Building"
npm run build

if systemctl list-unit-files 2>/dev/null | grep -q '^stocksync.service'; then
  echo "==> Restarting service"
  sudo systemctl restart stocksync
  sleep 2
  systemctl --no-pager --lines=0 status stocksync || true
else
  echo "==> No stocksync.service found; start it yourself with: npm run start"
fi

echo "==> Done"
