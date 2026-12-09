import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { runAutoBlogSync } from "@/lib/autoBlogSync";

export const dynamic = "force-dynamic";

function verifyCronAuthorization(request: NextRequest): { ok: true } | { ok: false; status: number; error: string } {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return { ok: false, status: 503, error: "CRON_SECRET is not configured." };
  }

  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return { ok: false, status: 401, error: "Unauthorized: Missing Bearer token." };
  }

  const token = authHeader.slice(7).trim();
  const a = Buffer.from(token, "utf8");
  const b = Buffer.from(cronSecret, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { ok: false, status: 401, error: "Unauthorized: Invalid CRON_SECRET." };
  }

  return { ok: true };
}

export async function GET(request: NextRequest) {
  const auth = verifyCronAuthorization(request);
  if (!auth.ok) {
    return NextResponse.json(
      { success: false, error: auth.error },
      { status: auth.status }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const force = searchParams.get("force") === "true";

    const result = await runAutoBlogSync({ force });

    return NextResponse.json({
      executedAt: new Date().toISOString(),
      ...result,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Auto blog sync endpoint error";
    return NextResponse.json(
      {
        success: false,
        error: errorMessage,
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
