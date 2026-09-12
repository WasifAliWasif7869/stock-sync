/**
 * Reference data the application cannot run without: the permission catalogue,
 * the three roles and their grants, the settings singleton and the default
 * expense categories.
 *
 * Shared by the demo seed and the bootstrap script so the rules live in exactly
 * one place — a role losing a permission because two files drifted apart would
 * be a silent security bug.
 */
import type { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import {
  ALL_PERMISSIONS,
  PERMISSIONS,
  ROLES,
  ROLE_PERMISSIONS,
  type RoleName,
} from "../src/lib/permissions";

const slugify = (input: string) =>
  input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export async function seedPermissionsAndRoles(prisma: PrismaClient) {
  for (const key of ALL_PERMISSIONS) {
    const meta = PERMISSIONS[key];
    await prisma.permission.upsert({
      where: { key },
      create: { key, group: meta.group, label: meta.label },
      update: { group: meta.group, label: meta.label },
    });
  }

  const permissions = await prisma.permission.findMany();
  const byKey = new Map(permissions.map((p) => [p.key, p.id]));

  for (const roleName of Object.keys(ROLES) as RoleName[]) {
    const meta = ROLES[roleName];
    const role = await prisma.role.upsert({
      where: { name: roleName },
      create: {
        name: roleName,
        label: meta.label,
        description: meta.description,
        isSystem: true,
      },
      update: { label: meta.label, description: meta.description, isSystem: true },
    });

    // Rewritten wholesale so a permission removed from the matrix is revoked.
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: ROLE_PERMISSIONS[roleName]
        .map((key) => byKey.get(key))
        .filter((id): id is string => Boolean(id))
        .map((permissionId) => ({ roleId: role.id, permissionId })),
      skipDuplicates: true,
    });
  }

  return { permissions: permissions.length, roles: Object.keys(ROLES).length };
}

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Rent", color: "#6366f1" },
  { name: "Electricity", color: "#f59e0b" },
  { name: "Internet", color: "#06b6d4" },
  { name: "Salaries", color: "#10b981" },
  { name: "Transport", color: "#8b5cf6" },
  { name: "Marketing", color: "#ec4899" },
  { name: "Maintenance", color: "#f97316" },
  { name: "Other", color: "#64748b" },
];

export async function seedExpenseCategories(prisma: PrismaClient) {
  for (const category of DEFAULT_EXPENSE_CATEGORIES) {
    await prisma.expenseCategory.upsert({
      where: { slug: slugify(category.name) },
      create: { name: category.name, slug: slugify(category.name), color: category.color },
      update: { color: category.color },
    });
  }
  return DEFAULT_EXPENSE_CATEGORIES.length;
}

/** Creates the settings row if absent; never overwrites what a user has edited. */
export async function ensureSettings(
  prisma: PrismaClient,
  overrides: Record<string, unknown> = {},
) {
  return prisma.setting.upsert({
    where: { id: "singleton" },
    create: { id: "singleton", ...overrides },
    update: {},
  });
}

export interface AdminInput {
  name: string;
  email: string;
  password: string;
}

/**
 * Creates (or re-points) the first admin. Safe to re-run: an existing account
 * with the same email has its password and role reset rather than duplicated.
 */
export async function createAdminUser(prisma: PrismaClient, input: AdminInput) {
  const role = await prisma.role.findUnique({ where: { name: "ADMIN" } });
  if (!role) {
    throw new Error("The ADMIN role is missing — seed permissions and roles first.");
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const email = input.email.trim().toLowerCase();

  return prisma.user.upsert({
    where: { email },
    create: { email, name: input.name, passwordHash, roleId: role.id, isActive: true },
    update: { name: input.name, passwordHash, roleId: role.id, isActive: true },
    select: { id: true, name: true, email: true },
  });
}
