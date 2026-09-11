import { prisma } from "@/lib/prisma";
import { profileSchema } from "@/modules/auth/schemas";
import { readBody, route } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";

export const PATCH = route({}, async ({ request, user }) => {
  const input = await readBody(request, profileSchema);

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { name: input.name, phone: input.phone || null },
    select: { id: true, name: true, email: true, phone: true },
  });

  await recordAudit({
    userId: user.id,
    action: "user.profile_updated",
    entity: "User",
    entityId: user.id,
    summary: `${updated.name} updated their profile`,
  });

  return updated;
});
