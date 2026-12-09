
import crypto from "crypto";
import { normalizeError } from "@/lib/errors";
import { NextRequest, NextResponse } from "next/server";
import { requireAdminRole } from "@/lib/auth";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { logActivity } from "@/lib/activityLog";
import { sendRefundConfirmationEmail } from "@/lib/emailService";
import { logCustomerEvent } from "@/lib/customerStore";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireAdminRole(["SUPER_ADMIN"]);
    if (authResult instanceof NextResponse) return authResult;

    const { id } = await params;
    const body = await request.json().catch(() => ({}));
    const { reason, amount: customAmount } = body;

    if (!isSupabaseConfigured()) {
      return NextResponse.json(
        { success: false, error: { message: "Database not configured", code: "SERVICE_UNAVAILABLE" } },
        { status: 503 }
      );
    }

    if (!isStripeConfigured()) {
      return NextResponse.json(
        { success: false, error: { message: "Stripe is not configured; refunds cannot be processed.", code: "PAYMENT_UNAVAILABLE" } },
        { status: 503 }
      );
    }

    // Retrieve order and payment records
    const { data: order, error: orderErr } = await supabaseAdmin
      .from("orders")
      .select(`
        *,
        payments (
          stripe_payment_intent_id,
          stripe_session_id,
          amount
        )
      `)
      .eq("id", id)
      .single();

    if (orderErr || !order) {
      return NextResponse.json(
        { success: false, error: { message: "Order not found", code: "NOT_FOUND" } },
        { status: 404 }
      );
    }

    if (order.payment_status === "REFUNDED") {
      return NextResponse.json(
        { success: false, error: { message: "Order has already been fully refunded.", code: "ALREADY_REFUNDED" } },
        { status: 400 }
      );
    }

    const totalAmount = Number(order.total_amount) || 0;
    const alreadyRefunded = Number(order.refunded_amount) || 0;
    const remainingAmount = Math.max(0, Number((totalAmount - alreadyRefunded).toFixed(2)));
    const refundAmount = customAmount !== undefined && customAmount !== null && customAmount !== ""
      ? Number(customAmount)
      : remainingAmount;

    if (!Number.isFinite(refundAmount) || refundAmount <= 0 || refundAmount > remainingAmount + 0.001) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: `Invalid refund amount. Must be between $0.01 and $${remainingAmount.toFixed(2)}.`,
            code: "INVALID_REFUND_AMOUNT",
          },
        },
        { status: 400 }
      );
    }

    const paymentRecord = Array.isArray(order.payments) ? order.payments[0] : order.payments;
    let paymentIntentId: string | null =
      order.stripe_payment_intent_id ||
      paymentRecord?.stripe_payment_intent_id ||
      null;
    const checkoutSessionId: string | null =
      (typeof order.payment_id === "string" && order.payment_id.startsWith("cs_") ? order.payment_id : null) ||
      paymentRecord?.stripe_session_id ||
      null;

    // Resolve PaymentIntent from stored Checkout Session for existing orders
    if (!paymentIntentId && checkoutSessionId) {
      const session = await stripe.checkout.sessions.retrieve(checkoutSessionId);
      const sessionOrderNum = session.metadata?.orderNumber || session.client_reference_id;
      if (sessionOrderNum && sessionOrderNum !== order.order_number) {
        return NextResponse.json(
          { success: false, error: { message: "Stripe session does not belong to this order.", code: "ORDER_MISMATCH" } },
          { status: 409 }
        );
      }
      paymentIntentId =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;
    }

    if (!paymentIntentId || paymentIntentId.startsWith("pi_mock")) {
      return NextResponse.json(
        {
          success: false,
          error: {
            message: "Unable to resolve a verified Stripe PaymentIntent for this order.",
            code: "PAYMENT_INTENT_MISSING",
          },
        },
        { status: 409 }
      );
    }

    // Verify PaymentIntent belongs to this order
    if (checkoutSessionId) {
      const session = await stripe.checkout.sessions.retrieve(checkoutSessionId);
      const sessionPi =
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.payment_intent?.id || null;
      if (sessionPi && sessionPi !== paymentIntentId) {
        return NextResponse.json(
          { success: false, error: { message: "PaymentIntent does not match the order's Checkout Session.", code: "ORDER_MISMATCH" } },
          { status: 409 }
        );
      }
    }

    // Persist resolved PaymentIntent immediately
    if (!order.stripe_payment_intent_id) {
      await supabaseAdmin
        .from("orders")
        .update({ stripe_payment_intent_id: paymentIntentId })
        .eq("id", order.id);
    }

    const amountCents = Math.round(refundAmount * 100);
    const idempotencyKey = `refund:${order.id}:${amountCents}:${Math.round(alreadyRefunded * 100)}:${crypto
      .createHash("sha256")
      .update(String(reason || "admin"))
      .digest("hex")
      .slice(0, 12)}`;

    let stripeRefund;
    try {
      stripeRefund = await stripe.refunds.create(
        {
          payment_intent: paymentIntentId,
          amount: amountCents,
          reason: "requested_by_customer",
          metadata: {
            orderId: String(order.id),
            orderNumber: String(order.order_number),
            adminId: String(authResult.id),
          },
        },
        { idempotencyKey }
      );
    } catch (stripeErrCause: unknown) {
      const stripeErr = normalizeError(stripeErrCause);
      await supabaseAdmin
        .from("orders")
        .update({
          refund_status: "FAILED",
          refund_reason: reason || stripeErr.message,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      return NextResponse.json(
        {
          success: false,
          error: { message: `Stripe refund failed: ${stripeErr.message}`, code: "STRIPE_REFUND_FAILED" },
        },
        { status: 502 }
      );
    }

    const newTotalRefunded = Number((alreadyRefunded + refundAmount).toFixed(2));
    const isFullRefund = newTotalRefunded >= totalAmount - 0.005;
    const refundStatus = (stripeRefund.status || "pending").toUpperCase();

    if (refundStatus === "FAILED" || refundStatus === "CANCELED") {
      await supabaseAdmin
        .from("orders")
        .update({
          stripe_refund_id: stripeRefund.id,
          refund_status: refundStatus,
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      return NextResponse.json(
        {
          success: false,
          error: { message: `Stripe reported refund status: ${refundStatus}.`, code: "REFUND_NOT_SUCCEEDED" },
        },
        { status: 502 }
      );
    }

    if (refundStatus === "PENDING") {
      // Do NOT mark order REFUNDED or revoke grants until Stripe confirms success via webhook
      await supabaseAdmin
        .from("orders")
        .update({
          stripe_payment_intent_id: paymentIntentId,
          stripe_refund_id: stripeRefund.id,
          refund_status: "PENDING",
          refund_reason: reason || "Administrative refund submitted",
          updated_at: new Date().toISOString(),
        })
        .eq("id", order.id);

      return NextResponse.json({
        success: true,
        status: "PENDING",
        stripeRefundId: stripeRefund.id,
        message: `Refund ${stripeRefund.id} is pending Stripe confirmation. Access will update automatically when confirmed.`,
      });
    }

    // Stripe confirmed SUCCEEDED
    const nextPaymentStatus = isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED";
    const nextOrderStatus = isFullRefund ? "CANCELLED" : order.order_status;

    const { error: updateErr } = await supabaseAdmin
      .from("orders")
      .update({
        payment_status: nextPaymentStatus,
        order_status: nextOrderStatus,
        refunded_amount: newTotalRefunded,
        refund_reason: reason || "Administrative refund approved",
        stripe_payment_intent_id: paymentIntentId,
        stripe_refund_id: stripeRefund.id,
        refund_status: "SUCCEEDED",
        updated_at: new Date().toISOString(),
      })
      .eq("id", order.id);

    if (updateErr) throw updateErr;

    // Only revoke download grants on confirmed FULL refund
    if (isFullRefund) {
      await supabaseAdmin
        .from("download_access")
        .update({ expires_at: new Date().toISOString() })
        .eq("order_id", order.id);
    }

    await sendRefundConfirmationEmail({
      email: order.customer_email,
      name: order.customer_name,
      orderNumber: order.order_number,
      refundAmount,
      reason: reason || "Administrative refund approved",
      orderId: order.id,
      customerId: order.customer_id,
    });

    await logActivity({
      user_id: authResult.id,
      user_name: authResult.name,
      user_role: authResult.role,
      action: isFullRefund ? "REFUND_ORDER" : "PARTIAL_REFUND_ORDER",
      entity_type: "orders",
      entity_id: order.id,
      description: `${isFullRefund ? "Refunded" : "Partially refunded"} order ${order.order_number} for $${refundAmount.toLocaleString()} (Stripe ${stripeRefund.id})`,
      details: { orderNumber: order.order_number, refundAmount, stripeRefundId: stripeRefund.id, reason, isFullRefund },
    });

    if (order.customer_id) {
      await logCustomerEvent({
        customer_id: order.customer_id,
        event_type: isFullRefund ? "ORDER_REFUNDED" : "ORDER_PARTIALLY_REFUNDED",
        actor_type: "ADMIN",
        actor_name: authResult.name,
        details: { orderNumber: order.order_number, refundAmount, stripeRefundId: stripeRefund.id, reason },
      });
    }

    return NextResponse.json({
      success: true,
      status: "SUCCEEDED",
      paymentStatus: nextPaymentStatus,
      stripeRefundId: stripeRefund.id,
      message: `Order ${order.order_number} ${isFullRefund ? "refunded" : "partially refunded"} successfully ($${refundAmount.toLocaleString()}).`,
    });
  } catch (errorCause: unknown) {
    const error = normalizeError(errorCause);
    console.error("Order refund error:", error);
    return NextResponse.json(
      { success: false, error: { message: error?.message || "Failed to process refund." } },
      { status: 500 }
    );
  }
}
