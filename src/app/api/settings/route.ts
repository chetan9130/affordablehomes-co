
import { normalizeError } from "@/lib/errors";
import { NextResponse } from "next/server";
import { getPublicSettings } from "@/lib/publicData";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const settings = await getPublicSettings();
    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch settings" },
      { status: 500 }
    );
  }
}
