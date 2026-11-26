# StockSync

Inventory, sales, purchasing and financials for a small or medium business — the
useful parts of an ERP without the weight of one.

- **Products & inventory** with multi-level categories, brands, images and a full
  stock-movement trail
- **Purchases & sales** that move stock atomically, snapshot cost at the moment of
  sale and produce true COGS, gross profit and net profit
- **Customers & vendors** with running ledgers and outstanding balances
- **Invoices** that print and export to PDF, **payments** that re-sync every related
  document, and **expenses** that feed the profit statement
- **Reports** for sales, purchases, profit & loss, inventory, customers and vendors,
  each with a date range, CSV export and print view
- **Public catalog** at `/products` showing only products explicitly marked public
- **Roles & permissions** enforced server-side on every request
- **Installable PWA** with a phone-first admin UI — tab bar, card lists and an
  offline shell

## Install it on a phone

StockSync is a progressive web app. Open it in a browser and install it:

- **Android / Chrome / Edge** — an "Install StockSync" prompt appears in the
  sidebar, or use the browser's _Install app_ menu item.
- **iOS / Safari** — tap **Share → Add to Home Screen**. The in-app prompt walks
  you through it.
- **Desktop Chrome / Edge** — the install icon in the address bar.

Installed, it runs full screen with its own icon, opens on the dashboard, and
offers shortcuts straight to **New sale**, **Products** and **Inventory** from a
long-press on the app icon.

### What works offline

Deliberately, not much — and that is the point. StockSync caches its own shell,
build assets and product images, so an app that is already open stays responsive
and a dropped connection shows a clear _No connection_ screen instead of a
browser error. **No page HTML and no API response is ever cached**, so nothing
with customer, pricing or profit data can be read back from a device that is
offline or signed out, and nobody can be shown a stale figure and believe it is
current. A persistent bar warns while the device is offline so a sale is never
recorded into the void.

The service worker (`public/sw.js`) is registered in production builds only. To
exercise it locally:

```bash
npm run build && npm run start      # then install / test at localhost:3000
```

Set `NEXT_PUBLIC_ENABLE_SW=true` to register it during `npm run dev` too. When it
is disabled the registrar actively unregisters any worker left behind by an
earlier production build, so development never serves stale assets.

Bump `VERSION` at the top of `public/sw.js` whenever you change caching rules —
old caches are dropped on activation and open tabs pick the new worker up.

### If the app ever loads unstyled

Two causes, both easy to spot:

1. **Something else is already on port 3000.** `next dev` silently moves to 3001,
   so the browser is talking to whatever held 3000 — often a forgotten
   `npm run start`. Next renames its process, so kill it by the right name:

   ```bash
   pkill -f "next-server"; pkill -f "next dev"
   lsof -ti:3000 | xargs kill -9      # only if something still holds it
   npm run dev
   ```

   Check the startup banner actually says `http://localhost:3000`.

2. **A service worker left over from a production build.** `localhost` is one
   origin for both dev and production, so a worker installed while testing
   `npm run start` keeps controlling the origin. The registrar detects this and
   unregisters it, clears its caches and reloads once — so a single refresh fixes
   it. To clear it by hand: DevTools → Application → Service workers →
   _Unregister_, then Storage → _Clear site data_.

## Mobile

The admin app is built for a phone, not merely shrunk to fit:

- A **bottom tab bar** (Home, Products, Stock, Sales, More) with a raised _Sell_
  button, and the full sidebar one tap away behind **More**.
- Every data table **becomes a card list below `md`** — product, sale, purchase,
  invoice, payment, customer, vendor, expense, inventory, stock-movement and
  audit rows all get a readable stacked layout instead of a sideways scroll.
- Sale and purchase **line items become cards** with labelled number pads, so
  recording a sale on a phone is genuinely workable.
- Filters and the advanced filter builder open in a **bottom sheet**.
- Inputs are 16px on iOS (no zoom-on-focus), controls grow to comfortable touch
  targets, and **safe-area insets** are respected top and bottom for notched
  devices.
- Pinch-zoom is left enabled — capping it would fail WCAG 1.4.4.

## Stack

Next.js (App Router) · React · TypeScript · Tailwind CSS · shadcn/ui · TanStack
Query · TanStack Table · React Hook Form · Zod · Prisma · PostgreSQL · Cloudflare R2

---

## Getting started

### 1. Install

```bash
npm install
```

### 2. Configure

```bash
cp .env.example .env
```

Then fill in `.env`:

| Variable              | Required | Notes                                                                                                                                     |
| --------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`        | yes      | Postgres connection string. On Supabase use the **Transaction pooler** URL.                                                               |
| `DIRECT_URL`          | yes      | Non-pooled connection used by `prisma migrate`. On Supabase use the **Session pooler** / direct URL. Locally it can match `DATABASE_URL`. |
| `SESSION_SECRET`      | yes      | Long random string — `openssl rand -base64 48`.                                                                                           |
| `NEXT_PUBLIC_APP_URL` | yes      | Public origin, used for sitemap and absolute links.                                                                                       |
| `STORAGE_DRIVER`      | no       | `r2` (default) or `local`.                                                                                                                |
| `R2_*`                | no       | Cloudflare R2 credentials. Leave blank to fall back to on-disk storage under `.uploads/`.                                                 |

### 3. Database

```bash
npx prisma generate
npx prisma migrate dev     # first run creates the schema
npm run db:bootstrap       # reference data and one admin account
```

### 4. Run

```bash
npm run dev
```

Open http://localhost:3000 for the public catalog, or
http://localhost:3000/login for the admin app.

### Seeded accounts

| Role    | Email                   | Password        |
| ------- | ----------------------- | --------------- |
| Admin   | `admin@stocksync.app`   | `Admin@12345`   |
| Manager | `manager@stocksync.app` | `Manager@12345` |
| Staff   | `staff@stocksync.app`   | `Staff@12345`   |

Change these before exposing the app to anything.

---

## Using Supabase

Supabase is just Postgres here — Prisma connects over the wire, so no Supabase
client library, and no Row Level Security. All access goes through this app's own
session and permission checks.

1. Create a project and note its **database password** (Project Settings →
   Database → _Reset database password_ if you did not save it).
2. Open **Project Settings → Database → Connection string** and copy **two**
   different URIs into `.env`:

   | Variable       | Which string           | Port   | Used for              |
   | -------------- | ---------------------- | ------ | --------------------- |
   | `DATABASE_URL` | **Transaction pooler** | `6543` | every runtime query   |
   | `DIRECT_URL`   | **Session pooler**     | `5432` | `prisma migrate` only |

3. Append **`?pgbouncer=true&connection_limit=10`** to `DATABASE_URL`.

   `connection_limit` depends on how you run the app: **10** for a long-running
   server (`npm start` on a VPS or PaaS), **1** for serverless/edge where every
   invocation gets its own pool. Setting `1` on a normal server serialises all
   traffic and requests start failing with _"Unable to start a transaction in the
   given time"_ the moment two people use it at once.

4. Apply the schema, then choose what goes in it:

   ```bash
   npx prisma migrate deploy

   # Reference data and one admin account:
   npm run db:bootstrap -- --email you@company.com --password 'your-password'

   npm run db:check          # confirms connection, migrations and row counts
   ```

### Three things that reliably break Prisma on Supabase

- **Missing `pgbouncer=true`.** Transaction pooling cannot carry Prisma's
  prepared statements. Without it you get intermittent
  `prepared statement "s0" already exists` errors under load — not at first, which
  makes it hard to spot later.
- **Using the direct host for `DIRECT_URL`.** `db.<ref>.supabase.co` is IPv6-only
  on newer projects, so `prisma migrate` fails on an IPv4-only network. The
  **Session pooler** host is IPv4 and works for migrations.
- **`connection_limit=1` on a long-running server.** Copied from serverless
  guidance, it gives Prisma a pool of one and everything queues behind it.

`npm run db:check` warns about the first two.

### Transaction timeouts and latency

Completing a sale writes the sale, its items, a stock movement per line, the
invoice and the payment in one interactive transaction, and serialises on the
document-number sequence row. With a database in another region those round trips
add up, and Prisma's 5s default transaction timeout starts killing healthy work
under concurrency. `TX_OPTIONS` in `src/lib/prisma.ts` raises it
(`maxWait` 15s, `timeout` 30s) and is applied to every interactive transaction.

If your database is far from your server, keep an eye on this — the fix is
latency, not the timeout.

### Moving data in from another Postgres

```bash
# dump the existing database (schema + data, without owner/ACL noise)
pg_dump "postgresql://user:pass@old-host:5432/stocksync" --no-owner --no-acl > dump.sql

# load it over Supabase's session connection
psql "$DIRECT_URL" -f dump.sql
```

For a clean start instead, run `prisma migrate deploy` then `npm run db:bootstrap`.

### A database for local development

There is no bundled local database. Either point `.env` at a **second free
Supabase project** used as your development environment, or install Postgres
directly:

```bash
brew install postgresql@16 && brew services start postgresql@16   # macOS
sudo apt install postgresql                                        # Debian/Ubuntu
createdb stocksync
# then set both URLs to postgresql://$USER@localhost:5432/stocksync
```

## Cloudflare R2

1. Create a bucket and an **S3 API token** scoped to it with object read/write.
2. Fill in `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and
   `R2_BUCKET_NAME` (`R2_BUCKET` is accepted too).
3. `R2_PUBLIC_URL` is **optional** — see below.

That is enough. Files upload to R2 and are served back through `/api/files/...`,
streamed with the account's own credentials, so **the bucket stays private**.

### About `R2_PUBLIC_URL`

Set it only to a genuinely public origin — your **r2.dev subdomain**
(`https://pub-xxxx.r2.dev`, enable _Public Development URL_ on the bucket) or a
**custom domain**. Product images are then served straight from Cloudflare's CDN
instead of through the app, which is faster and cheaper at scale.

> Do **not** use `https://<account-id>.r2.cloudflarestorage.com` here. That is
> the authenticated S3 API, not a public origin — anonymous requests to it return
> `400`, so every image would break. The app detects this value, warns, and falls
> back to serving through `/api/files`.

If you set a custom domain, add its hostname to `images.remotePatterns` in
`next.config.ts`.

### How uploads work

Credentials never reach the browser. Uploads post to `/api/uploads`, which checks
the session and permission, validates MIME type, file size and image dimensions,
then writes through the `StorageService` abstraction (`src/lib/storage/`). A
presigned-upload route (`/api/uploads/signed`) is available for large files.

With no R2 configuration at all the app writes to `.uploads/` on disk and serves
from the same `/api/files/...` route — fine for a single-server deployment.

---

## Starting from an empty database

The app has no public signup, and roles and permissions live in the database — so
a freshly migrated database needs bootstrapping before anyone can sign in:

```bash
npm run db:bootstrap -- --email you@company.com --password 'your-password' \
  --name 'Your Name' --business 'Your Company'
```

That creates the permission catalogue, the three roles and their grants, the
settings row, the default expense categories and one admin account — and nothing
else. Omit `--password` and a strong one is generated and printed once.

It is idempotent: re-run it to reset the admin password or re-apply role
permissions after changing `src/lib/permissions.ts`.

## Scripts

| Command              | What it does                                        |
| -------------------- | --------------------------------------------------- |
| `npm run dev`        | Development server                                  |
| `npm run build`      | Generate the Prisma client and build for production |
| `npm run start`      | Serve the production build                          |
| `npm run typecheck`  | `tsc --noEmit`                                      |
| `npm run lint`       | ESLint                                              |
| `npm run db:migrate` | Create and apply a migration in development         |
| `npm run db:deploy`  | Apply pending migrations (production)               |
| `npm run db:studio`  | Prisma Studio                                       |
| `npm run db:reset`   | Drop and re-migrate (no data is re-created)         |

---

## Deployment (plain Node on a VPS)

No containers. The app is a Node process behind a reverse proxy, with the
database on Supabase and files on R2 — nothing else to run.

### One-time server setup

```bash
# Node 20+ (22 recommended) and git
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs git

# A dedicated unprivileged user
sudo useradd --system --create-home --home-dir /srv/stocksync --shell /bin/bash stocksync

sudo -u stocksync git clone <your-repo> /srv/stocksync
cd /srv/stocksync
sudo -u stocksync cp .env.example .env
sudo -u stocksync nano .env          # DATABASE_URL, DIRECT_URL, SESSION_SECRET,
                                     # NEXT_PUBLIC_APP_URL, R2_*
sudo chmod 600 .env

sudo -u stocksync npm ci
sudo -u stocksync npx prisma migrate deploy
sudo -u stocksync npm run build

# Create the first admin (no public signup)
sudo -u stocksync npm run db:bootstrap -- --email you@company.com
```

### Run it as a service

```bash
sudo cp deploy/stocksync.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now stocksync

systemctl status stocksync
journalctl -u stocksync -f
```

The unit binds to `127.0.0.1:3000` only, restarts on failure, starts on boot and
is sandboxed so it can write nothing outside `.next/` and `.uploads/`.

### Put TLS in front

Either works — `deploy/Caddyfile.example` or `deploy/nginx.conf.example`:

```bash
# Caddy: certificates handled for you
sudo cp deploy/Caddyfile.example /etc/caddy/Caddyfile
sudo systemctl reload caddy

# or nginx + certbot
sudo cp deploy/nginx.conf.example /etc/nginx/sites-available/stocksync
sudo ln -s /etc/nginx/sites-available/stocksync /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d stocksync.example.com
```

> **If you use nginx**, keep the `client_max_body_size 12M;` line. nginx defaults
> to 1MB and will reject image and attachment uploads with a bare `413` that is
> easy to misread as an application bug.
>
> **TLS is not optional**: the session cookie is `Secure` in production, and the
> PWA will not install over plain HTTP.

### Updating

```bash
sudo -u stocksync ./scripts/deploy.sh
```

Pull, `npm ci`, `prisma migrate deploy`, build, restart — in that order, so the
schema is always ready before the new code serves traffic.

### Automatic deploys (GitHub Actions)

`.github/workflows/ci-cd.yml` has two jobs:

| Job      | Runs on                             | When                                                  | Does                                                                                     |
| -------- | ----------------------------------- | ----------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `verify` | GitHub-hosted Ubuntu                | Every PR and push to `main`                           | `npm ci`, lint, typecheck, production build; on `main` it uploads `.next` as an artifact |
| `deploy` | A self-hosted runner on your server | Push to `main` after `verify` passes, or a manual run | Checks out the commit, `scripts/deploy.sh <artifact>`, then polls `/api/health`          |

The deploy job runs **on the server itself** through a self-hosted runner. The
runner connects out to GitHub, so the server needs no public IP, open SSH port or
port forwarding. That makes it suitable for a machine on a home or office network.
It deploys the exact commit that passed `verify`, not whatever `main` points at
when the job starts.

The server never builds. `next build` needs far more memory than serving does,
so the build happens on GitHub and the server only unpacks it. Given an archive,
`deploy.sh` runs `npm ci` only when `package-lock.json` changed, applies
migrations, swaps the new `.next` into place and restarts. Run without an
argument, it still pulls and builds locally as before.

`NEXT_PUBLIC_APP_URL` is baked into the client bundle at build time, so set it as
a repository variable (Settings → Secrets and variables → Actions → Variables).
The build uses placeholder database values and never connects to the database.

One-time setup on the server, after the steps above:

```bash
# 1. Let the stocksync user restart the service without a password
sudo cp deploy/stocksync.sudoers /etc/sudoers.d/stocksync
sudo chmod 440 /etc/sudoers.d/stocksync
sudo visudo -cf /etc/sudoers.d/stocksync

# 2. Make sure the server's clone can fetch without prompting
#    (private repo: add a read-only deploy key under Settings → Deploy keys)
sudo -u stocksync git -C /srv/stocksync fetch origin

# 3. Install the runner as the stocksync user. Copy the download URL and token from
#    GitHub → Settings → Actions → Runners → New self-hosted runner → Linux
sudo mkdir -p /opt/actions-runner && sudo chown stocksync:stocksync /opt/actions-runner
cd /opt/actions-runner
sudo -u stocksync curl -o runner.tar.gz -L <download-url-from-github>
sudo -u stocksync tar xzf runner.tar.gz
sudo -u stocksync ./config.sh --url https://github.com/<owner>/<repo> \
  --token <token-from-github> --labels stocksync --name stocksync-server --unattended
sudo ./svc.sh install stocksync
sudo ./svc.sh start
```

The runner must have the `stocksync` label, because the deploy job targets
`[self-hosted, stocksync]`. If the app is not in `/srv/stocksync` or not on port
3000, set the `APP_DIR` or `HEALTH_URL` repository variables under
Settings → Secrets and variables → Actions → Variables.

> **Every merge to `main` runs `prisma migrate deploy` against the database in the
> server's `.env`.** Rehearse migrations locally first. To approve each deploy by
> hand, add required reviewers to the `production` environment under
> Settings → Environments.
>
> **Keep the repository private** while a self-hosted runner is attached. On a
> public repo, a pull request from a fork can run code on your server.

### Running it elsewhere

Nothing ties the app to a VPS. It is a standard Next.js app with a Postgres
connection string, so Vercel, Railway, Render or Fly work with no code changes.

#### Render

`deploy/render.yaml` is a ready Blueprint — move it to the repository root, or
copy these into an existing service:

| Setting           | Value                                                  |
| ----------------- | ------------------------------------------------------ |
| Build command     | `npm ci && npx prisma migrate deploy && npm run build` |
| Start command     | `npm run start`                                        |
| Health check path | `/login`                                               |

Then set `DATABASE_URL`, `DIRECT_URL`, `SESSION_SECRET`, `NEXT_PUBLIC_APP_URL`
and the `R2_*` variables in the dashboard.

Three things that bite on Render specifically:

- **Use `npm ci`, not pnpm.** This repo ships `package-lock.json`. Render's
  default `pnpm install` ignores it and re-resolves all 56 floating dependency
  ranges on every deploy, so builds are not reproducible and an upstream release
  can break production with no change of your own.
- **`NEXT_PUBLIC_APP_URL` must be set before the build**, to your full public
  origin (`https://your-service.onrender.com`). It is inlined into the client
  bundle at build time. An **empty** value is not the same as unset.
- **Do not pass `--hostname`.** Render provides `PORT` and needs the process on
  `0.0.0.0`; plain `npm run start` does both. The `--hostname 127.0.0.1` in
  `deploy/stocksync.service` is only for a VPS sitting behind its own proxy.

A free Render instance sleeps when idle, so the first request after a pause is
slow and the Supabase free tier pauses too — fine for evaluation, not for a shop
counter. See [Health checks](#health-checks) for what does and does not keep it
awake.

## Health checks

| Endpoint                 | Answers                         | Touches the database |
| ------------------------ | ------------------------------- | -------------------- |
| `GET /api/health`        | Is the process able to serve?   | no                   |
| `GET /api/health?deep=1` | Can it also reach the database? | yes                  |

Both are public and unauthenticated, return no version, hostname or record
counts, and are never cached.

```jsonc
// GET /api/health            -> 200
{ "status": "ok", "timestamp": "…", "uptimeSeconds": 412 }

// GET /api/health?deep=1     -> 200, or 503 when the database is unreachable
{ "status": "ok", "database": { "ok": true, "latencyMs": 512 }, … }
```

**Point the platform health check at the shallow one.** Render restarts instances
that fail it, so a health check that depends on the database turns a brief
Supabase hiccup into a restart loop. Use `?deep=1` from monitoring instead, where
a failure alerts a human rather than cycling the service.

`HEAD /api/health` works too, for probes that do not want a body.

### It will not stop a free instance sleeping

A common misconception worth stating plainly: **Render's health check does not
keep a free service awake.** It runs at deploy time to decide whether the new
instance is live. Free instances still spin down after roughly 15 minutes with no
inbound traffic, and cold-starting takes tens of seconds.

Only real inbound requests keep it up, so that means an external pinger —
UptimeRobot, cron-job.org, Better Stack or similar — hitting your URL every 5–10
minutes.

If you do that, ping **`/api/health?deep=1`**, not the shallow one. The Supabase
free tier pauses after about a week of database inactivity, and the shallow check
never touches the database — so it would keep Render awake while letting the
database go to sleep underneath it.

Weigh it up: keeping a free instance permanently awake is what the paid tier is
for, and a shop counter that stalls 30 seconds on the first sale of the morning
is a bad experience either way.

### Migrations

```bash
# development — creates a new migration from schema changes
npx prisma migrate dev --name describe_the_change

# production — applies migrations that already exist
npx prisma migrate deploy
```

### Backups

Supabase takes daily backups for you (Project Settings → Database → Backups).
For a copy you control:

```bash
# dump (uses the session connection from .env)
pg_dump "$DIRECT_URL" --no-owner --no-acl | gzip > backup-$(date +%F).sql.gz

# restore
gunzip -c backup-2026-01-01.sql.gz | psql "$DIRECT_URL"
```

Nightly, via cron on the server:

```cron
0 2 * * * cd /srv/stocksync && set -a && . ./.env && set +a && \
  pg_dump "$DIRECT_URL" --no-owner --no-acl | gzip > /srv/backups/db-$(date +\%F).sql.gz
```

Uploaded files live in R2, which Cloudflare replicates — enable **Object
versioning** on the bucket if you want point-in-time recovery. Only if you run
with `STORAGE_DRIVER=local` do you also need to back up `.uploads/`.

## How it is organised

```
src/
  app/
    (auth)/login            sign-in
    (public)/               public catalog: /, /products, /products/[slug]
    (print)/invoices/[id]   standalone printable invoice
    dashboard/              the admin application
    api/                    REST endpoints, all permission-checked
  components/
    ui/                     shadcn/ui primitives
    shared/                 data table, mobile cards, dialogs, uploader…
    layout/                 sidebar, header, mobile tab bar, command palette
    filters/                advanced filter builder
    pwa/                    service worker registrar, install prompt, offline UI
  lib/
    auth/                   password hashing, database-backed sessions
    filters/                filter schema, registry and safe Prisma builder
    storage/                StorageService abstraction (R2 + local drivers)
    http/                   route wrapper, error mapping, serialisation
    money.ts                Decimal helpers — no floating point anywhere
  modules/
    products/ categories/ inventory/ purchases/ sales/ customers/ vendors/
    invoices/ payments/ expenses/ reports/ users/ settings/ public/
prisma/
  schema.prisma             data model
  reference-data.ts         roles, permissions and expense categories
public/
  sw.js                     service worker
  icons/                    PWA icons (any + maskable)
```

Each module keeps its own `schemas.ts` (Zod), `service.ts` (business logic, the
only place that touches Prisma) and `components/`. React components never hold
business logic, and the API layer never trusts the client.

### Money and stock

Every monetary column is `Decimal` in Postgres and handled with `Prisma.Decimal`
in code — there is no floating point arithmetic in any calculation. Quantities
use three decimal places so fractional units (kg, litres) work.

Stock only ever changes through `applyStockMovement`, which updates the product
balance and writes the matching `StockMovement` inside the caller's transaction.
Completing a sale creates the sale, its items, the stock movements, the invoice
and the payment in one transaction — if any step fails nothing is written.

`SaleItem.unitCost` is captured when the sale is recorded, so historical profit
never drifts when a product's purchase cost changes later.

### Permissions

`src/lib/permissions.ts` is the single source of truth. Roles and permissions are
rows in the database (synced from that file via `npm run db:sync-roles`), the session loads the granted keys,
and every API route declares what it requires:

```ts
export const POST = route({ permission: "sale.create" }, async ({ user }) => { … })
```

Sensitive fields are redacted server-side rather than hidden in the UI: a Staff
user requesting `/api/products` receives no cost data at all.

### Advanced filters

The product list supports nested AND/OR condition groups. The client builds a
structured tree, base64url-encodes it into the `filter` query parameter, and the
server validates every field and operator against a registry before turning it
into a Prisma `where` object (`src/lib/filters/build.ts`). No SQL ever crosses the
network, and filtering by a field you lack permission for is rejected.

Filters can be saved per user, or shared with everyone by an admin.

## Integration API

Other StockSync services (the separate `stock-sync-finance` app) read shop data
through `/api/integration/*`. Every request carries `Authorization: Bearer
$INTEGRATION_TOKEN`; with the variable unset the endpoints answer 401.

| Endpoint | Returns |
| --- | --- |
| `POST /api/integration/auth/login` | Verifies an email + password and returns the user profile |
| `GET /api/integration/users` | Every account with role and home branch |
| `GET /api/integration/branches` | Branches |
| `GET /api/integration/inventory/valuation?branchId=` | Stock value at cost and selling price for one branch |
| `GET /api/integration/inventory/items?branchId=&q=&page=` | Itemised stock, same shape as `/api/inventory` |
| `GET /api/integration/documents?type=purchase\|sale&id=&since=&branchId=` | Completed, paid purchases or sales |
| `GET /api/integration/settings` | Business name and currency |

Generate the token with `openssl rand -hex 32` and set the same value as
`STOCKSYNC_API_TOKEN` in the finance app.
