
import { normalizeError } from "@/lib/errors";
import { NextResponse } from "next/server";
import { destroyAdminSession } from "@/lib/auth";

export async function POST() {
  try {
    await destroyAdminSession();
    const response = NextResponse.json({
      success: true,
      message: "Successfully logged out.",
    });
    response.cookies.delete("admin_session");
    return response;
  } catch (errorCause: unknown) {
      const error = normalizeError(errorCause);
    console.error("Logout error:", error);
    return NextResponse.json(
      {
        success: false,
        error: { message: "Failed to logout.", code: "SERVER_ERROR" },
      },
      { status: 500 }
    );
  }
}
