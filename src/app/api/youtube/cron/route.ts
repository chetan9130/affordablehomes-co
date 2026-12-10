import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { syncYouTubeChannel } from "@/lib/youtubeService";
import { readAutoSyncConfigFromDb, saveAutoSyncConfig } from "@/lib/videoStore";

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
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const config = await readAutoSyncConfigFromDb();
    if (!config.enabled) {
      return NextResponse.json({
        message: "Auto-sync is disabled in admin settings.",
        config,
      });
    }

    const result = await syncYouTubeChannel({
      maxPages: config.syncScope === "full" ? 5 : 2,
      includeAllHistorical: true,
    });

    const now = new Date();
    const interval = config.intervalMinutes || 60;
    const nextRun = new Date(now.getTime() + interval * 60 * 1000).toISOString();

    const updatedConfig = {
      ...config,
      lastRunAt: now.toISOString(),
      nextRunAt: nextRun,
      lastRunStatus: (result.success ? "success" : "error") as "success" | "error",
      lastRunMessage: result.message,
      history: [
        {
          executedAt: now.toISOString(),
          newVideos: result.newVideosCount || 0,
          updatedVideos: result.updatedVideosCount || 0,
          status: (result.success ? "success" : "error") as "success" | "error",
        },
        ...(config.history || []).slice(0, 9),
      ],
    };
    await saveAutoSyncConfig(updatedConfig);

    return NextResponse.json({
      cronExecutedAt: now.toISOString(),
      result,
      autoSync: updatedConfig,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Cron execution failed";
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
