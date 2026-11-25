
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getPublicProductBySlug } from "@/lib/publicData";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const product = await getPublicProductBySlug(slug);

    if (!product) {
      return NextResponse.json(
        { success: false, error: "Product not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch product" },
      { status: 500 }
    );
  }
}
