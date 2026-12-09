
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getPublicProducts, toCatalogProducts } from "@/lib/publicData";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category") || undefined;
    const search = searchParams.get("search") || undefined;
    const isFeatured = searchParams.get("isFeatured") === "true";
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const rawLimit = searchParams.get("limit");
    const limit = rawLimit ? Math.min(200, Math.max(1, parseInt(rawLimit, 10) || 48)) : 48;
    const lean = searchParams.get("fields") !== "full";

    const allMatches = await getPublicProducts({ category, search, isFeatured });
    const total = allMatches.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const sliced = allMatches.slice(start, start + limit);
    const data = lean ? toCatalogProducts(sliced) : sliced;

    return NextResponse.json(
      {
        success: true,
        count: data.length,
        total,
        page,
        limit,
        totalPages,
        data,
      },
      {
        headers: {
          "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
        },
      }
    );
  } catch (errorCause: unknown) {
    const error = normalizeError(errorCause);
    console.error("Error fetching public products:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch products" },
      { status: 500 }
    );
  }
}
