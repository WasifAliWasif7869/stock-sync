import { readBody, serviceRoute } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";
import { integrationLoginSchema } from "@/modules/integration/schemas";
import { verifyIntegrationLogin } from "@/modules/integration/service";

export const POST = serviceRoute(async ({ request }) => {
  const { email, password } = await readBody(request, integrationLoginSchema);
  const user = await verifyIntegrationLogin(email, password);

  await recordAudit({
    userId: user.id,
    action: "auth.login",
    entity: "User",
    entityId: user.id,
    summary: `${user.name} signed in via integration`,
  });

  return { user };
});
