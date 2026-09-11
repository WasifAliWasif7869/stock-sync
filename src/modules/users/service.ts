import { prisma } from "@/lib/prisma";
import { ConflictError, NotFoundError } from "@/lib/http/errors";
import { hashPassword } from "@/lib/auth/password";
import type { UserCreateInput, UserUpdateInput } from "@/modules/users/schemas";

export async function listUsers() {
  const users = await prisma.user.findMany({
    orderBy: [{ isActive: "desc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      isActive: true,
      lastLoginAt: true,
      createdAt: true,
      role: { select: { id: true, name: true, label: true } },
      _count: { select: { sessions: true } },
    },
  });

  return users.map((user) => ({
    ...user,
    lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
    createdAt: user.createdAt.toISOString(),
    activeSessions: user._count.sessions,
  }));
}

export async function listRoles() {
  const roles = await prisma.role.findMany({
    orderBy: { name: "asc" },
    include: {
      permissions: { include: { permission: true } },
      _count: { select: { users: true } },
    },
  });

  return roles.map((role) => ({
    id: role.id,
    name: role.name,
    label: role.label,
    description: role.description,
    isSystem: role.isSystem,
    userCount: role._count.users,
    permissions: role.permissions.map((entry) => ({
      key: entry.permission.key,
      label: entry.permission.label,
      group: entry.permission.group,
    })),
  }));
}

export async function createUser(input: UserCreateInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new ConflictError("An account with that email already exists.");

  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      phone: input.phone,
      passwordHash: await hashPassword(input.password),
      roleId: input.roleId,
      isActive: input.isActive,
    },
    select: { id: true, name: true, email: true },
  });
}

export async function updateUser(
  id: string,
  input: UserUpdateInput,
  actingUserId: string,
) {
  const user = await prisma.user.findUnique({
    where: { id },
    include: { role: true },
  });
  if (!user) throw new NotFoundError("User not found.");

  // Guard against locking everyone out of administration.
  if (user.role.name === "ADMIN" && (input.isActive === false || input.roleId)) {
    const admins = await prisma.user.count({
      where: { role: { name: "ADMIN" }, isActive: true },
    });
    if (admins <= 1) {
      throw new ConflictError("This is the last active admin — keep at least one.");
    }
  }

  if (id === actingUserId && input.isActive === false) {
    throw new ConflictError("You cannot deactivate your own account.");
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.roleId !== undefined ? { roleId: input.roleId } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.password ? { passwordHash: await hashPassword(input.password) } : {}),
    },
    select: { id: true, name: true, email: true },
  });

  // Changing a password or disabling an account ends that user's sessions.
  if (input.password || input.isActive === false || input.roleId) {
    await prisma.session.deleteMany({ where: { userId: id } });
  }

  return updated;
}

export async function deleteUser(id: string, actingUserId: string) {
  if (id === actingUserId) {
    throw new ConflictError("You cannot delete your own account.");
  }

  const user = await prisma.user.findUnique({
    where: { id },
    include: {
      role: true,
      _count: {
        select: { sales: true, purchases: true, payments: true, expenses: true },
      },
    },
  });
  if (!user) throw new NotFoundError("User not found.");

  if (
    user._count.sales > 0 ||
    user._count.purchases > 0 ||
    user._count.payments > 0 ||
    user._count.expenses > 0
  ) {
    throw new ConflictError(
      "This user has transaction history. Deactivate the account instead.",
    );
  }

  await prisma.user.delete({ where: { id } });
  return { deleted: true };
}
