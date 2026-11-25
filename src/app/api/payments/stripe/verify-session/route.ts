import { NextRequest } from "next/server";
import { verifyCheckoutSession } from "@/lib/verifyCheckoutSession";

export async function GET(request: NextRequest) {
  return verifyCheckoutSession(request.nextUrl.searchParams.get("session_id") || request.nextUrl.searchParams.get("sessionId"));
}
