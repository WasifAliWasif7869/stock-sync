import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { apiError } from "@/lib/http/route";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ user: null }, { status: 200 });
    }
    return NextResponse.json({ user });
  } catch (error) {
    return apiError(error);
  }
}
