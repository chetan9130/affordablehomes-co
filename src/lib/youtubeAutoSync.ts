import { syncYouTubeChannel } from "./youtubeService";
import { readAutoSyncConfigFromDb, saveAutoSyncConfig } from "./videoStore";

let isBackgroundSyncRunning = false;
let lastAttemptAt = 0;
const MIN_ATTEMPT_COOLDOWN_MS = 5 * 60 * 1000; // 5 minutes safety cooldown per process

/**
 * Checks whether YouTube auto-sync is enabled and past its scheduled nextRunAt.
 * If due, runs a lightweight sync in the background without blocking the caller.
 */
export function triggerAutoSyncIfDue(): void {
  if (typeof window !== "undefined") return;
  if (isBackgroundSyncRunning) return;

  const apiKey = process.env.YOUTUBE_API_KEY?.trim();
  const channelId = process.env.YOUTUBE_CHANNEL_ID?.trim();
  if (!apiKey || !channelId) return;

  const nowMs = Date.now();
  if (nowMs - lastAttemptAt < MIN_ATTEMPT_COOLDOWN_MS) return;

  lastAttemptAt = nowMs;
  isBackgroundSyncRunning = true;

  void (async () => {
    try {
      const config = await readAutoSyncConfigFromDb();
      if (!config.enabled) return;

      const nextRunMs = config.nextRunAt ? new Date(config.nextRunAt).getTime() : 0;
      if (Number.isFinite(nextRunMs) && nextRunMs > Date.now()) {
        return;
      }

      const result = await syncYouTubeChannel({
        maxPages: config.syncScope === "full" ? 5 : 2,
        includeAllHistorical: true,
      });

      const now = new Date();
      const interval = config.intervalMinutes || 60;
      const nextRun = new Date(now.getTime() + interval * 60 * 1000).toISOString();

      await saveAutoSyncConfig({
        ...config,
        lastRunAt: now.toISOString(),
        nextRunAt: nextRun,
        lastRunStatus: result.success ? "success" : "error",
        lastRunMessage: result.message,
        history: [
          {
            executedAt: now.toISOString(),
            newVideos: result.newVideosCount || 0,
            updatedVideos: result.updatedVideosCount || 0,
            status: result.success ? "success" : "error",
          },
          ...(config.history || []).slice(0, 9),
        ],
      });
    } catch (err) {
      console.error("Background YouTube auto-sync failed:", err);
    } finally {
      isBackgroundSyncRunning = false;
    }
  })();
}
