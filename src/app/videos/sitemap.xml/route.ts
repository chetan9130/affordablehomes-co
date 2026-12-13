import { NextResponse } from "next/server";
import { PRODUCTION_CANONICAL_HOST } from "@/lib/seo";
import { getVideoSitemapChunks } from "@/lib/videoSitemap";

export const revalidate = 3600;

export async function GET() {
  const baseUrl = PRODUCTION_CANONICAL_HOST || "https://affordablehomes.co";
  const chunks = await getVideoSitemapChunks();
  const lastMod = new Date().toISOString();

  const entries = chunks
    .map(
      ({ id }) =>
        `  <sitemap>\n    <loc>${baseUrl}/videos/sitemap/${id}.xml</loc>\n    <lastmod>${lastMod}</lastmod>\n  </sitemap>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</sitemapindex>\n`;

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
