/**
 * Syncs the permission catalogue and the role → permission matrix from
 * src/lib/permissions.ts into the database. Nothing else is touched: no users,
 * products, transactions or settings, and roles that are not in the matrix are
 * left alone.
 *
 * Run it after adding a permission or a role, here and on every deployment.
 *
 *   npm run db:sync-roles -- --dry-run   # show the diff, write nothing
 *   npm run db:sync-roles
 */
import { PrismaClient } from "@prisma/client";
import {
  ALL_PERMISSIONS,
  ROLES,
  ROLE_PERMISSIONS,
  type RoleName,
} from "../src/lib/permissions";
import { seedPermissionsAndRoles } from "../prisma/reference-data";

const prisma = new PrismaClient();

async function report() {
  const [roles, permissions] = await Promise.all([
    prisma.role.findMany({
      include: {
        permissions: { include: { permission: true } },
        _count: { select: { users: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.permission.findMany({ select: { key: true } }),
  ]);

  const dbKeys = new Set(permissions.map((entry) => entry.key));
  const newKeys = ALL_PERMISSIONS.filter((key) => !dbKeys.has(key));
  const orphanKeys = [...dbKeys].filter(
    (key) => !(ALL_PERMISSIONS as readonly string[]).includes(key),
  );

  console.log(
    `Permissions: ${permissions.length} in database, ${ALL_PERMISSIONS.length} in code`,
  );
  if (newKeys.length) console.log(`  to create: ${newKeys.join(", ")}`);
  if (orphanKeys.length)
    console.log(`  in database but not in code: ${orphanKeys.join(", ")}`);
  if (!newKeys.length && !orphanKeys.length) console.log("  up to date");

  console.log("\nRoles:");
  const dbRoleNames = new Set(roles.map((role) => role.name));

  for (const role of roles) {
    const isKnown = role.name in ROLES;
    const header = `  ${role.name} — ${role._count.users} user(s), ${role.permissions.length} permission(s)`;

    if (!isKnown) {
      console.log(`${header}  (not in the matrix — left untouched)`);
      continue;
    }

    const wanted = ROLE_PERMISSIONS[role.name as RoleName] as readonly string[];
    const current = role.permissions.map((entry) => entry.permission.key);
    const granted = wanted.filter((key) => !current.includes(key));
    const revoked = current.filter((key) => !wanted.includes(key));

    console.log(header);
    if (granted.length) console.log(`      grant:  ${granted.join(", ")}`);
    if (revoked.length) console.log(`      revoke: ${revoked.join(", ")}`);
    if (!granted.length && !revoked.length) console.log("      no change");
  }

  const missingRoles = Object.keys(ROLES).filter((name) => !dbRoleNames.has(name));
  if (missingRoles.length) console.log(`\n  roles to create: ${missingRoles.join(", ")}`);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");

  await report();

  if (dryRun) {
    console.log("\nDry run — nothing was written.");
    return;
  }

  const { permissions, roles } = await seedPermissionsAndRoles(prisma);
  console.log(`\nSynced ${permissions} permissions across ${roles} roles.`);
}

main()
  .catch((error) => {
    console.error("\nRole sync failed:");
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
