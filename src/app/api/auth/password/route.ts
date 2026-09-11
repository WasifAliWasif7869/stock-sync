import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { changePasswordSchema } from "@/modules/auth/schemas";
import { readBody, route } from "@/lib/http/route";
import { AppError } from "@/lib/http/errors";
import { recordAudit } from "@/lib/audit";

export const POST = route({}, async ({ request, user }) => {
  const input = await readBody(request, changePasswordSchema);

  const record = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  const ok = await verifyPassword(input.currentPassword, record.passwordHash);
  if (!ok) {
    throw new AppError("Your current password is not correct.", 400, "invalid_password");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: await hashPassword(input.newPassword) },
  });

  // Every other session is invalidated so a stolen cookie cannot outlive the change.
  await prisma.session.deleteMany({ where: { userId: user.id } });

  await recordAudit({
    userId: user.id,
    action: "auth.password_changed",
    entity: "User",
    entityId: user.id,
    summary: `${user.name} changed their password`,
  });

  return { ok: true };
});
