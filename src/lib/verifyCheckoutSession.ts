import { NextResponse } from "next/server";
import crypto from "crypto";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { getOrderByIdOrNumber, saveCustomOrder } from "@/lib/orderStore";
import { getPublicFloorPlanBySlug } from "@/lib/publicData";

function failure(message: string, code: string, status: number) {
  return NextResponse.json({ success: false, error: { message, code } }, { status });
}

export async function verifyCheckoutSession(sessionId: string | null) {
  if (!sessionId || !/^cs_(test|live)_[a-zA-Z0-9]+$/.test(sessionId)) {
    return failure("A valid Stripe checkout session is required.", "INVALID_SESSION", 400);
  }
  if (!isStripeConfigured()) return failure("Payment verification is unavailable.", "PAYMENT_UNAVAILABLE", 503);

  try {
    // No access or order mutations occur until Stripe confirms the payment.
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.status !== "complete" || session.payment_status !== "paid") {
      return failure("Payment has not been completed.", "PAYMENT_NOT_PAID", 400);
    }
    const orderNumber = session.metadata?.orderNumber || session.client_reference_id;
    const planSlug = session.metadata?.primaryPlanSlug || session.metadata?.planSlug || session.metadata?.floorPlanId;
    if (!orderNumber || !planSlug || session.amount_total == null || session.currency !== "usd") {
      return failure("Checkout is missing order details.", "INVALID_ORDER", 400);
    }
    const plan = await getPublicFloorPlanBySlug(planSlug);
    if (!plan?.filePath) return failure("The purchased file is unavailable. Please contact support.", "FILE_UNAVAILABLE", 404);

    // A stable token and expiry prevent page refreshes from extending a grant.
    const secret = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_API_KEY;
    if (!secret) return failure("Payment verification is unavailable.", "PAYMENT_UNAVAILABLE", 503);
    let downloadToken = crypto.createHmac("sha256", secret).update(`download:${sessionId}`).digest("hex");
    let expiresAt = new Date((session.created + 7 * 24 * 60 * 60) * 1000).toISOString();
    const amountPaid = session.amount_total / 100;

    if (isSupabaseConfigured()) {
      const { data: order, error: orderError } = await supabaseAdmin.from("orders")
        .select("id, order_number, customer_email, total_amount, payment_status, order_status")
        .eq("payment_id", sessionId).maybeSingle();
      if (orderError) throw orderError;
      if (!order || order.order_number !== orderNumber || Math.round(Number(order.total_amount) * 100) !== session.amount_total) {
        return failure("Checkout does not match the recorded order.", "ORDER_MISMATCH", 409);
      }
      if (order.payment_status === "REFUNDED" || order.order_status === "CANCELLED") {
        return failure("This order no longer has download access.", "ACCESS_REVOKED", 403);
      }
      const { error: updateError } = await supabaseAdmin.from("orders")
        .update({ payment_status: "PAID", order_status: "COMPLETED", updated_at: new Date().toISOString() })
        .eq("id", order.id).neq("payment_status", "REFUNDED").neq("order_status", "CANCELLED");
      if (updateError) throw updateError;
      const { data: grants, error: grantError } = await supabaseAdmin.from("download_access")
        .select("download_token:token, expires_at")
        .eq("order_id", order.id).order("created_at", { ascending: true }).limit(1);
      if (grantError) throw grantError;
      if (grants?.length) {
        downloadToken = grants[0].download_token;
        expiresAt = grants[0].expires_at;
      } else {
        const { error } = await supabaseAdmin.from("download_access").upsert({
          order_id: order.id, customer_email: order.customer_email,
          token: downloadToken, floor_plan_id: plan.id,
          expires_at: expiresAt, download_count: 0, max_downloads: 5,
        }, { onConflict: "token", ignoreDuplicates: true });
        if (error) throw error;
      }
    } else {
      const order = getOrderByIdOrNumber(orderNumber);
      if (!order || order.payment_id !== sessionId || Math.round(order.total_amount * 100) !== session.amount_total) {
        return failure("Checkout does not match the recorded order.", "ORDER_MISMATCH", 409);
      }
      if (order.payment_status === "REFUNDED" || order.order_status === "CANCELLED") {
        return failure("This order no longer has download access.", "ACCESS_REVOKED", 403);
      }
      const existing = order.download_access[0];
      if (existing) {
        downloadToken = existing.download_token;
        expiresAt = existing.expires_at;
      }
      saveCustomOrder({ ...order, payment_status: "PAID", order_status: "COMPLETED",
        download_access: existing ? order.download_access : [{
          id: downloadToken, download_token: downloadToken, expires_at: expiresAt,
          download_count: 0, max_downloads: 5, file_path: plan.filePath, title: plan.title,
        }],
      });
    }
    return NextResponse.json({ success: true, verified: true,
      downloadToken, downloadUrl: `/api/downloads/${downloadToken}`,
      orderNumber, planTitle: plan.title, expiresAt, amountPaid,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Payment verification failed:", error);
    return failure("Unable to verify or fulfill this payment. Please try again.", "UNVERIFIED", 502);
  }
}
