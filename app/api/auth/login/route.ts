import { NextRequest, NextResponse } from "next/server";
import { createSession, credentialsMatch, getAuthConfig, isDevelopmentDemoLogin, SESSION_COOKIE } from "@/lib/auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  const config = getAuthConfig();
  if (!config) {
    return NextResponse.json({ error: "Admin sign-in is not configured." }, { status: 503 });
  }

  try {
    const body = await request.json() as { email?: unknown; password?: unknown };
    if (typeof body.email !== "string" || typeof body.password !== "string") {
      return NextResponse.json({ error: "Enter your email and password." }, { status: 400 });
    }
    if (!isDevelopmentDemoLogin(body.email, body.password) && !credentialsMatch(body.email, body.password, config)) {
      return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
    }

    const session = createSession(config.email, config.secret);
    const response = NextResponse.json({ email: config.email });
    response.cookies.set(SESSION_COOKIE, session.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: session.maxAge,
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Sign-in request was invalid." }, { status: 400 });
  }
}
