import { NextRequest, NextResponse } from "next/server";
import { buildVideoSitemapChunkXml } from "@/lib/videoSitemap";

export const revalidate = 3600;

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const match = /^(\d+)(?:\.xml)?$/.exec((id || "").trim());
  if (!match) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const chunkId = parseInt(match[1], 10);
  if (!Number.isFinite(chunkId) || chunkId < 0 || chunkId > 100) {
    return new NextResponse("Not Found", { status: 404 });
  }

  const xml = await buildVideoSitemapChunkXml(chunkId);

  return new NextResponse(xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
