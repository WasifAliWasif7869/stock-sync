import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { loginSchema } from "@/modules/auth/schemas";
import { apiError, readBody } from "@/lib/http/route";
import { AppError } from "@/lib/http/errors";
import { recordAudit } from "@/lib/audit";

export async function POST(request: Request) {
  try {
    const { email, password } = await readBody(request, loginSchema);

    const user = await prisma.user.findUnique({
      where: { email },
      include: { role: true },
    });

    // Always run a comparison so a missing account and a wrong password take a
    // comparable amount of time.
    const passwordOk = await verifyPassword(
      password,
      user?.passwordHash ??
        "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinva",
    );

    if (!user || !passwordOk) {
      throw new AppError(
        "Those credentials do not match our records.",
        401,
        "invalid_credentials",
      );
    }

    if (!user.isActive) {
      throw new AppError("This account has been deactivated.", 403, "account_disabled");
    }

    const headerList = await headers();
    await createSession(user.id, {
      userAgent: headerList.get("user-agent"),
      ip: headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? null,
    });

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await recordAudit({
      userId: user.id,
      action: "auth.login",
      entity: "User",
      entityId: user.id,
      summary: `${user.name} signed in`,
    });

    return NextResponse.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role.name },
    });
  } catch (error) {
    return apiError(error);
  }
}
