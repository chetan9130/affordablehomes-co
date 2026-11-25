
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { getPublicPageBySlug } from "@/lib/publicData";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const page = await getPublicPageBySlug(slug);

    if (!page) {
      return NextResponse.json(
        { success: false, error: "Page not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: page,
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Error in public page API route:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Server error" },
      { status: 500 }
    );
  }
}
