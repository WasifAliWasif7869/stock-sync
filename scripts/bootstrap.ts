/**
 * Prepares an empty database for real use: permission catalogue, roles, the
 * settings row, default expense categories and one admin account.
 *
 * No demo data. Idempotent — safe to re-run to reset the admin password.
 *
 *   npm run db:bootstrap -- --email you@company.com --password '…' --name 'Your Name'
 *
 * Values may also come from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME.
 */
import { randomBytes } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import {
  createAdminUser,
  ensureSettings,
  seedExpenseCategories,
  seedPermissionsAndRoles,
} from "../prisma/reference-data";

const prisma = new PrismaClient();

function readArg(name: string): string | undefined {
  const flag = `--${name}`;
  const index = process.argv.indexOf(flag);
  if (index !== -1 && process.argv[index + 1]) return process.argv[index + 1];
  const inline = process.argv.find((arg) => arg.startsWith(`${flag}=`));
  return inline ? inline.slice(flag.length + 1) : undefined;
}

async function main() {
  const email = readArg("email") ?? process.env.ADMIN_EMAIL;
  const name = readArg("name") ?? process.env.ADMIN_NAME ?? "Administrator";
  const businessName = readArg("business") ?? process.env.BUSINESS_NAME;

  // A generated password is safer than a weak default nobody changes.
  const generated = randomBytes(12).toString("base64url");
  const password = readArg("password") ?? process.env.ADMIN_PASSWORD ?? generated;
  const wasGenerated = password === generated;

  if (!email) {
    console.error(
      "An admin email is required.\n\n" +
        "  npm run db:bootstrap -- --email you@company.com --password 'your-password'\n",
    );
    process.exit(1);
  }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    console.error(`"${email}" is not a valid email address.`);
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("The password must be at least 8 characters.");
    process.exit(1);
  }

  console.log("Bootstrapping StockSync…\n");

  const { permissions, roles } = await seedPermissionsAndRoles(prisma);
  console.log(`  permissions       ${permissions}`);
  console.log(`  roles             ${roles} (admin, manager, staff, shop keeper)`);

  const categories = await seedExpenseCategories(prisma);
  console.log(`  expense categories ${categories}`);

  await ensureSettings(prisma, businessName ? { businessName } : {});
  console.log(`  settings          ready${businessName ? ` (${businessName})` : ""}`);

  const admin = await createAdminUser(prisma, { name, email, password });
  console.log(`  admin             ${admin.name} <${admin.email}>`);

  console.log("\nDone. Sign in at /login with:");
  console.log(`  email    ${admin.email}`);
  console.log(`  password ${wasGenerated ? password : "(the one you provided)"}`);
  if (wasGenerated) {
    console.log("\n  ^ generated for you — save it now, it is not stored anywhere.");
  }
  console.log(
    "\nThe catalogue is empty: add categories, brands and products, or run\n" +
      "`npm run db:seed` if you want the demo dataset instead.",
  );
}

main()
  .catch((error) => {
    console.error("\nBootstrap failed:");
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
