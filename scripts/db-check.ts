/**
 * Verifies the configured database before and after a migration, so switching
 * providers is a checked operation rather than a hopeful one.
 *
 *   npm run db:check
 */
import { PrismaClient } from "@prisma/client";

const mask = (url: string | undefined): string => {
  if (!url) return "(unset)";
  return url.replace(/(:\/\/[^:]+:)[^@]+@/, "$1••••@");
};

const parse = (url: string | undefined) => {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return {
      host: parsed.hostname,
      port: parsed.port || "5432",
      database: parsed.pathname.replace(/^\//, "") || "(default)",
      params: parsed.searchParams,
    };
  } catch {
    return null;
  }
};

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  const directUrl = process.env.DIRECT_URL;

  console.log("Database configuration");
  console.log("  DATABASE_URL :", mask(databaseUrl));
  console.log("  DIRECT_URL   :", mask(directUrl));

  const pooled = parse(databaseUrl);
  const direct = parse(directUrl);

  if (!pooled) {
    console.error("\n✗ DATABASE_URL is missing or not a valid connection string.");
    process.exit(1);
  }

  const isSupabase = /supabase/.test(pooled.host) || /supabase/.test(direct?.host ?? "");
  if (isSupabase) {
    console.log("\nSupabase detected.");

    const pooling = pooled.port === "6543" || pooled.host.includes("pooler");
    if (pooling && pooled.params.get("pgbouncer") !== "true") {
      console.warn(
        "  ⚠ DATABASE_URL uses the pooler but is missing `?pgbouncer=true`.\n" +
          "    Prisma will try to use prepared statements, which transaction\n" +
          "    pooling does not support. Add it to avoid intermittent errors.",
      );
    }
    if (!pooling) {
      console.warn(
        "  ⚠ DATABASE_URL does not look like the pooled connection (port 6543).\n" +
          "    The app should use the transaction pooler for runtime queries.",
      );
    }
    if (direct && (direct.port === "6543" || direct.params.get("pgbouncer") === "true")) {
      console.warn(
        "  ⚠ DIRECT_URL looks pooled. `prisma migrate` needs a session-mode\n" +
          "    connection — use the Session pooler (port 5432) or the direct host.",
      );
    }
  }

  const prisma = new PrismaClient();
  try {
    const [version] = await prisma.$queryRaw<{ version: string }[]>`SELECT version()`;
    console.log("\n✓ Connected");
    console.log("  server:", version.version.split(" ").slice(0, 2).join(" "));

    const migrations = await prisma.$queryRaw<
      { migration_name: string; finished_at: Date | null }[]
    >`SELECT migration_name, finished_at FROM _prisma_migrations ORDER BY started_at`.catch(
      () => [],
    );

    if (migrations.length === 0) {
      console.log("\n  No migrations applied yet — run: npx prisma migrate deploy");
    } else {
      console.log(`\n  Migrations applied: ${migrations.length}`);
      for (const migration of migrations) {
        console.log(
          `    ${migration.finished_at ? "✓" : "…"} ${migration.migration_name}`,
        );
      }
    }

    const counts = await Promise.all([
      prisma.user.count().catch(() => -1),
      prisma.product.count().catch(() => -1),
      prisma.sale.count().catch(() => -1),
      prisma.purchase.count().catch(() => -1),
      prisma.category.count().catch(() => -1),
    ]);
    const [users, products, sales, purchases, categories] = counts;

    if (users < 0) {
      console.log("\n  Tables not present yet.");
    } else {
      console.log("\n  Rows:");
      console.log(`    users ${users}, products ${products}, categories ${categories}`);
      console.log(`    sales ${sales}, purchases ${purchases}`);
      if (users === 0) console.log("\n  Empty database — run: npx prisma db seed");
    }
  } catch (error) {
    console.error("\n✗ Could not connect.");
    console.error(" ", error instanceof Error ? error.message.split("\n")[0] : error);
    console.error(
      "\n  Common causes:\n" +
        "   • wrong password (Supabase → Project Settings → Database → Reset password)\n" +
        "   • using the direct host on an IPv4-only network — use the Session pooler\n" +
        "   • the project is paused (free tier pauses after inactivity)",
    );
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
