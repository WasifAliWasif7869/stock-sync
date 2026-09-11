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
npx prisma db seed         # realistic demo data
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

1. Create a project, then open **Project Settings → Database → Connection string**.
2. Put the **Transaction pooler** URI in `DATABASE_URL` and the **Session pooler**
   (or direct) URI in `DIRECT_URL`.
3. Run `npx prisma migrate deploy` followed by `npx prisma db seed`.

Prisma talks to Supabase over plain Postgres, so no Supabase client library is
needed. Row Level Security is not used — all access goes through this app's own
session and permission checks.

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
| `npm run db:seed`    | Seed demo data                                      |
| `npm run db:studio`  | Prisma Studio                                       |
| `npm run db:reset`   | Drop, re-migrate and re-seed                        |

---

## Deployment (Docker on a normal VPS)

```bash
cp .env.example .env      # then set POSTGRES_PASSWORD, SESSION_SECRET, NEXT_PUBLIC_APP_URL
docker compose up -d --build
```

The app container runs `prisma migrate deploy` on start, so a fresh volume comes
up with the schema in place. Seed once if you want demo data:

```bash
docker compose exec app npx prisma db seed
```

Put a reverse proxy (Caddy, nginx, Traefik) in front for TLS and point it at
port 3000.

### Migrations

```bash
# development — creates a new migration from schema changes
npx prisma migrate dev --name describe_the_change

# production — applies migrations that already exist
docker compose exec app npx prisma migrate deploy
```

### Backups

```bash
# dump
docker compose exec -T db pg_dump -U stocksync stocksync | gzip > backup-$(date +%F).sql.gz

# restore
gunzip -c backup-2026-01-01.sql.gz | docker compose exec -T db psql -U stocksync stocksync
```

Uploaded files live either in R2 (backed up by Cloudflare) or in the `uploads`
Docker volume when using the local driver:

```bash
docker run --rm -v stock-sync-web_uploads:/data -v "$PWD":/backup alpine \
  tar czf /backup/uploads-$(date +%F).tar.gz -C /data .
```

A nightly cron entry is usually enough:

```cron
0 2 * * * cd /srv/stocksync && docker compose exec -T db pg_dump -U stocksync stocksync | gzip > /srv/backups/db-$(date +\%F).sql.gz
```

---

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
  seed.ts                   demo data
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
rows in the database (seeded from that file), the session loads the granted keys,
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
