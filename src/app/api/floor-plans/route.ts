
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getPublicFloorPlans } from "@/lib/publicData";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || undefined;
    const search = searchParams.get("search") || undefined;

    const rawData = await getPublicFloorPlans({ category, search });
    // Strip internal storage/file paths from public API responses; paid downloads use signed URLs via /api/downloads/[token]
    const data = rawData.map(({ filePath: _fp, ...pub }) => pub);

    return NextResponse.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Error fetching public floor plans:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch floor plans" },
      { status: 500 }
    );
  }
}
