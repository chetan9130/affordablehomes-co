
import crypto from "crypto";
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { parseYouTubeAtomFeed } from "@/lib/youtubeRss";
import { generateSeoBlogFromVideo } from "@/lib/seoBlogGenerator";
import { readBlogsFromStore, saveCustomBlog } from "@/lib/blogStore";
import { readVideosFromStore, upsertVideo } from "@/lib/videoStore";
import { fetchYouTubeVideoByUrl, KNOWN_DEMO_VIDEO_IDS } from "@/lib/youtubeService";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const CHANNEL_ID_REGEX = /^UC[a-zA-Z0-9_-]{22}$/;

function verifyWebSubSignature(rawBody: Buffer, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader || !secret) return false;
  const match = signatureHeader.trim().match(/^(sha1|sha256)=([a-f0-9]+)$/i);
  if (!match) return false;

  const algorithm = match[1].toLowerCase();
  const providedHex = match[2].toLowerCase();
  const expectedHex = crypto.createHmac(algorithm, secret).update(rawBody).digest("hex");

  const providedBuf = Buffer.from(providedHex, "utf8");
  const expectedBuf = Buffer.from(expectedHex, "utf8");
  if (providedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

/**
 * Handles Google WebSub (PubSubHubbub) challenge verification.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("hub.mode");
  const challenge = searchParams.get("hub.challenge");
  const topic = searchParams.get("hub.topic") || "";
  const verifyToken = searchParams.get("hub.verify_token") || "";

  if (mode === "subscribe" || mode === "unsubscribe") {
    const expectedChannelId = process.env.YOUTUBE_CHANNEL_ID?.trim();
    if (!expectedChannelId || !CHANNEL_ID_REGEX.test(expectedChannelId)) {
      return NextResponse.json({ error: "YouTube channel configuration missing." }, { status: 503 });
    }

    const expectedTopic = `https://www.youtube.com/xml/feeds/videos.xml?channel_id=${expectedChannelId}`;
    if (topic && topic !== expectedTopic) {
      return NextResponse.json({ error: "Invalid hub.topic for configured channel." }, { status: 403 });
    }

    const expectedVerifyToken = process.env.YOUTUBE_WEBSUB_VERIFY_TOKEN?.trim();
    if (expectedVerifyToken) {
      const a = Buffer.from(verifyToken, "utf8");
      const b = Buffer.from(expectedVerifyToken, "utf8");
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return NextResponse.json({ error: "Invalid hub.verify_token." }, { status: 403 });
      }
    }

    if (challenge && challenge.length <= 256) {
      return new NextResponse(challenge, {
        status: 200,
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      });
    }
    return NextResponse.json({ error: "Missing hub.challenge." }, { status: 400 });
  }

  return NextResponse.json({ status: "ready", service: "YouTube WebSub Webhook" });
}

/**
 * Handles incoming YouTube video push notifications from Google WebSub.
 */
export async function POST(request: NextRequest) {
  try {
    const websubSecret = process.env.YOUTUBE_WEBSUB_SECRET?.trim();
    if (!websubSecret) {
      return NextResponse.json(
        { success: false, error: "YouTube WebSub secret is not configured." },
        { status: 503 }
      );
    }

    const expectedChannelId = process.env.YOUTUBE_CHANNEL_ID?.trim();
    if (!expectedChannelId || !CHANNEL_ID_REGEX.test(expectedChannelId)) {
      return NextResponse.json(
        { success: false, error: "YOUTUBE_CHANNEL_ID is not configured." },
        { status: 503 }
      );
    }

    const rawBytes = Buffer.from(await request.arrayBuffer());
    const signatureHeader =
      request.headers.get("x-hub-signature-256") ||
      request.headers.get("x-hub-signature");

    if (!verifyWebSubSignature(rawBytes, signatureHeader, websubSecret)) {
      return NextResponse.json(
        { success: false, error: "Invalid or missing WebSub HMAC signature." },
        { status: 401 }
      );
    }

    const rawXml = rawBytes.toString("utf8").trim();
    if (!rawXml) {
      return NextResponse.json(
        { success: false, error: "Empty WebSub notification payload rejected." },
        { status: 400 }
      );
    }

    // Validate channel ID embedded in Atom XML matches our configured channel
    const xmlChannelMatch = rawXml.match(/<yt:channelId>([\s\S]*?)<\/yt:channelId>/i);
    const xmlChannelId = xmlChannelMatch?.[1]?.trim();
    if (!xmlChannelId || xmlChannelId !== expectedChannelId) {
      return NextResponse.json(
        { success: false, error: "Notification channel ID does not match configured channel." },
        { status: 403 }
      );
    }

    const parsedVideos = parseYouTubeAtomFeed(rawXml, expectedChannelId);
    if (parsedVideos.length === 0) {
      return NextResponse.json(
        { success: false, error: "No valid video entries found in WebSub notification." },
        { status: 400 }
      );
    }

    const existingVideos = readVideosFromStore();
    const existingVideoIds = new Set(existingVideos.map((v) => v.youtubeVideoId));
    const existingBlogs = readBlogsFromStore();
    const existingBlogSlugs = new Set(existingBlogs.map((b) => b.slug));

    const createdBlogs: string[] = [];
    const skippedVideoIds: string[] = [];

    for (const parsed of parsedVideos) {
      const videoId = parsed.youtubeVideoId?.trim();
      if (!videoId || !VIDEO_ID_REGEX.test(videoId) || KNOWN_DEMO_VIDEO_IDS.has(videoId)) {
        continue;
      }

      // Deduplicate against local store and Supabase
      let alreadyImported = existingVideoIds.has(videoId);
      if (!alreadyImported && isSupabaseConfigured()) {
        const { data: dbVideo } = await supabaseAdmin
          .from("videos")
          .select("id")
          .eq("youtube_video_id", videoId)
          .maybeSingle();
        if (dbVideo) alreadyImported = true;
      }

      if (alreadyImported) {
        skippedVideoIds.push(videoId);
        continue;
      }

      // Fetch canonical metadata directly from YouTube Data API (never trust raw XML fields alone)
      const canonical = await fetchYouTubeVideoByUrl(videoId);
      if (!canonical || canonical.channelId !== expectedChannelId) {
        continue;
      }

      // 1. Register canonical video
      await upsertVideo({
        youtubeVideoId: videoId,
        title: canonical.title || parsed.title,
        description: canonical.description || "",
        thumbnail: canonical.thumbnail || parsed.thumbnail,
        publishedAt: canonical.publishedAt || parsed.publishedAt,
        channelId: canonical.channelId,
        channelTitle: canonical.channelTitle || parsed.channelTitle,
        duration: canonical.duration,
        views: canonical.views,
        category: (canonical.category || "Building Tours") as any,
        isShort: canonical.isShort,
        isPublished: true,
      });
      existingVideoIds.add(videoId);

      // 2. Generate SEO Blog (deduplicated by slug)
      const newBlog = generateSeoBlogFromVideo({
        youtubeVideoId: videoId,
        title: canonical.title || parsed.title,
        description: canonical.description || "",
        publishedAt: canonical.publishedAt || parsed.publishedAt,
        thumbnail: canonical.thumbnail || parsed.thumbnail,
        channelTitle: canonical.channelTitle || parsed.channelTitle,
        duration: canonical.duration,
        views: canonical.views,
        category: canonical.category,
      });

      if (!existingBlogSlugs.has(newBlog.slug)) {
        saveCustomBlog(newBlog);
        existingBlogSlugs.add(newBlog.slug);

        if (isSupabaseConfigured()) {
          const { error: dbErr } = await supabaseAdmin.from("blogs").upsert(
            {
              id: newBlog.id,
              slug: newBlog.slug,
              title: newBlog.title,
              category: newBlog.category,
              read_time: newBlog.readTime,
              excerpt: newBlog.excerpt,
              content: newBlog.content,
              featured_image: newBlog.image,
              published_at: newBlog.publishedAt,
              author_name: newBlog.author,
              status: "PUBLISHED",
              categories: newBlog.categories,
              tags: newBlog.tags,
              embedded_video_url: newBlog.embeddedVideoUrl,
              seo_title: newBlog.seoTitle,
              meta_description: newBlog.metaDescription,
              image_alt_text: newBlog.imageAltText,
              canonical_url: newBlog.canonicalUrl,
              key_takeaways: newBlog.keyTakeaways,
              created_at: newBlog.createdAt,
              updated_at: newBlog.updatedAt,
            },
            { onConflict: "slug" }
          );
          if (dbErr) {
            console.error("Supabase webhook blog insert error:", dbErr);
          }
        }
        createdBlogs.push(newBlog.slug);
      }
    }

    return NextResponse.json({
      success: true,
      receivedVideos: parsedVideos.length,
      createdBlogs,
      skippedVideoIds,
    });
  } catch (errorCause: unknown) {
    const error = normalizeError(errorCause);
    console.error("Webhook processing error:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to process YouTube webhook" },
      { status: 500 }
    );
  }
}
