import { PRODUCTION_CANONICAL_HOST } from "@/lib/seo";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

/** Number of video URLs to include per sub-sitemap. Google allows up to 50,000. */
export const VIDEO_SITEMAP_CHUNK_SIZE = 1000;

export async function getVideoSitemapChunks(): Promise<Array<{ id: number }>> {
  let totalVideos = 20001;

  if (isSupabaseConfigured()) {
    try {
      const { count, error } = await supabase
        .from("videos")
        .select("id", { count: "exact", head: true })
        .or("is_published.eq.true,is_published.is.null");

      if (!error && typeof count === "number" && count > 0) {
        totalVideos = count;
      }
    } catch {
      // use fallback
    }
  }

  const numChunks = Math.max(1, Math.ceil(totalVideos / VIDEO_SITEMAP_CHUNK_SIZE));
  return Array.from({ length: numChunks }, (_, i) => ({ id: i }));
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export async function buildVideoSitemapChunkXml(chunkId: number): Promise<string> {
  const baseUrl = PRODUCTION_CANONICAL_HOST || "https://affordablehomes.co";
  const from = chunkId * VIDEO_SITEMAP_CHUNK_SIZE;
  const to = from + VIDEO_SITEMAP_CHUNK_SIZE - 1;

  let entries: string[] = [];

  if (isSupabaseConfigured()) {
    try {
      const { data, error } = await supabase
        .from("videos")
        .select("slug, published_at")
        .or("is_published.eq.true,is_published.is.null")
        .order("published_at", { ascending: false })
        .range(from, to);

      if (!error && Array.isArray(data)) {
        entries = data
          .filter((v) => v.slug && !v.slug.includes("<"))
          .map((v) => {
            const loc = escapeXml(`${baseUrl}/videos/${v.slug}`);
            const lastmod = v.published_at
              ? new Date(v.published_at).toISOString()
              : new Date().toISOString();
            return `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>0.7</priority>\n  </url>`;
          });
      }
    } catch {
      // return empty urlset on error
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join("\n")}\n</urlset>\n`;
}
