import { readBody, route } from "@/lib/http/route";
import { ForbiddenError } from "@/lib/http/errors";
import { recordAudit } from "@/lib/audit";
import { clearPreviewRole, setPreviewRole } from "@/lib/auth/session";
import { ROLES } from "@/lib/permissions";
import { previewRoleSchema } from "@/modules/auth/schemas";

export const POST = route({}, async ({ request, user }) => {
  if ((user.previewingFrom ?? user.role).name !== ROLES.ADMIN.name) {
    throw new ForbiddenError("Only admins can preview other roles.");
  }

  const { role } = await readBody(request, previewRoleSchema);
  await setPreviewRole(role);

  await recordAudit({
    userId: user.id,
    action: "auth.preview_role_started",
    entity: "User",
    entityId: user.id,
    summary: `${user.name} started previewing as ${ROLES[role].label}`,
  });

  return { role };
});

export const DELETE = route({}, async ({ user }) => {
  await clearPreviewRole();

  if (user.previewingFrom) {
    await recordAudit({
      userId: user.id,
      action: "auth.preview_role_ended",
      entity: "User",
      entityId: user.id,
      summary: `${user.name} stopped previewing as ${user.role.label}`,
    });
  }

  return { ok: true };
});
