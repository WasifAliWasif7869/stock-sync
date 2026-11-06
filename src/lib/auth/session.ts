import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { hasPermission, ROLES, type PermissionKey } from "@/lib/permissions";

export const SESSION_COOKIE = "stocksync_session";
export const PREVIEW_ROLE_COOKIE = "stocksync_preview_role";
const SESSION_TTL_DAYS = 14;

type SessionRole = { id: string; name: string; label: string };

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  avatarKey: string | null;
  role: SessionRole;
  branch: { id: string; name: string; code: string } | null;
  permissions: PermissionKey[];
  previewingFrom: SessionRole | null;
}

const hashToken = (token: string): string =>
  createHash("sha256").update(`${token}:${env.sessionSecret}`).digest("hex");

export const constantTimeEqual = (a: string, b: string): boolean => {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
};

export async function createSession(
  userId: string,
  meta: { userAgent?: string | null; ip?: string | null } = {},
): Promise<{ token: string; expiresAt: Date }> {
  const token = randomBytes(48).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000);

  await prisma.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ip: meta.ip ?? null,
    },
  });

  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
    expires: expiresAt,
  });

  return { token, expiresAt };
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session
      .deleteMany({ where: { tokenHash: hashToken(token) } })
      .catch(() => undefined);
  }
  store.delete(SESSION_COOKIE);
  store.delete(PREVIEW_ROLE_COOKIE);
}

export async function setPreviewRole(roleName: string): Promise<void> {
  const store = await cookies();
  store.set(PREVIEW_ROLE_COOKIE, roleName, {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProduction,
    path: "/",
  });
}

export async function clearPreviewRole(): Promise<void> {
  const store = await cookies();
  store.delete(PREVIEW_ROLE_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
          branch: { select: { id: true, name: true, code: true } },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (!session.user.isActive) return null;

  const actualRole: SessionRole = {
    id: session.user.role.id,
    name: session.user.role.name,
    label: session.user.role.label,
  };
  const user: SessionUser = {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    avatarKey: session.user.avatarKey,
    role: actualRole,
    branch: session.user.branch,
    permissions: session.user.role.permissions.map(
      (rp) => rp.permission.key as PermissionKey,
    ),
    previewingFrom: null,
  };

  const previewName = store.get(PREVIEW_ROLE_COOKIE)?.value;
  if (
    actualRole.name !== ROLES.ADMIN.name ||
    !previewName ||
    previewName === actualRole.name
  ) {
    return user;
  }

  const previewRole = await prisma.role.findUnique({
    where: { name: previewName },
    include: { permissions: { include: { permission: true } } },
  });
  if (!previewRole) return user;

  return {
    ...user,
    role: { id: previewRole.id, name: previewRole.name, label: previewRole.label },
    permissions: previewRole.permissions.map((rp) => rp.permission.key as PermissionKey),
    previewingFrom: actualRole,
  };
}

/**
 * Permission check for pages and public routes, which have no RouteContext and
 * therefore no `can` helper. Signed-out visitors are granted nothing.
 */
export async function sessionCan(permission: PermissionKey): Promise<boolean> {
  const user = await getSessionUser();
  return user ? hasPermission(user.permissions, permission) : false;
}

export async function purgeExpiredSessions(): Promise<void> {
  await prisma.session.deleteMany({ where: { expiresAt: { lt: new Date() } } });
}
