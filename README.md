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

1. Create a bucket and an **S3 API token** with object read/write on it.
2. Fill in `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
   `R2_BUCKET_NAME`.
3. Set `R2_PUBLIC_URL` to the bucket's public `r2.dev` URL or your custom domain,
   and add that hostname to `images.remotePatterns` in `next.config.ts` if it is
   not already matched.

Credentials never reach the browser: uploads post to `/api/uploads`, which
validates type, size and image dimensions before writing through the
`StorageService` abstraction (`src/lib/storage/`). A presigned-upload route
(`/api/uploads/signed`) is available for large files.

With no R2 configuration the app writes to `.uploads/` and serves files from
`/api/files/...`, which is fine for a single-server deployment.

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
    shared/                 data table, filters, dialogs, uploader…
    layout/                 sidebar, header, command palette, session context
    filters/                advanced filter builder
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
