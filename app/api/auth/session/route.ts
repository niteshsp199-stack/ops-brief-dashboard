import { NextRequest, NextResponse } from "next/server";
import { getAuthConfig, SESSION_COOKIE, verifySession } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const config = getAuthConfig();
  if (!config) return NextResponse.json({ authenticated: false }, { status: 503 });

  const session = verifySession(request.cookies.get(SESSION_COOKIE)?.value, config.secret);
  if (!session) return NextResponse.json({ authenticated: false }, { status: 401 });
  return NextResponse.json({ authenticated: true, email: session.email });
}
