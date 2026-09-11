import { NextResponse } from "next/server";
import { destroySession, getSessionUser } from "@/lib/auth/session";
import { apiError } from "@/lib/http/route";
import { recordAudit } from "@/lib/audit";

export async function POST() {
  try {
    const user = await getSessionUser();
    if (user) {
      await recordAudit({
        userId: user.id,
        action: "auth.logout",
        entity: "User",
        entityId: user.id,
        summary: `${user.name} signed out`,
      });
    }
    await destroySession();
    return NextResponse.json({ ok: true });
  } catch (error) {
    return apiError(error);
  }
}
