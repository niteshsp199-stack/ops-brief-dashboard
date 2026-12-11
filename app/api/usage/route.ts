import { NextRequest, NextResponse } from "next/server";
import { cleanData } from "@/lib/cleanData";
import { getAuthConfig, SESSION_COOKIE, verifySession } from "@/lib/auth";
import rawUsageData from "@/service-usage.json";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const authConfig = getAuthConfig();
  if (!authConfig || !verifySession(request.cookies.get(SESSION_COOKIE)?.value, authConfig.secret)) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  try {
    if (request.nextUrl.searchParams.get("view") === "raw") {
      return NextResponse.json(rawUsageData, {
        headers: { "Cache-Control": "no-store" },
      });
    }

    const cleaned = cleanData(rawUsageData as unknown);
    return NextResponse.json(cleaned, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Unable to load service usage data", error);
    return NextResponse.json({ error: "Unable to load usage data." }, { status: 500 });
  }
}
