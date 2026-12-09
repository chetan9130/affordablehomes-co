import { NextRequest, NextResponse } from "next/server";
import type Stripe from "stripe";
import { constructStripeWebhookEvent, stripe } from "@/lib/stripe";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { isWebhookProcessed, logWebhookEvent } from "@/lib/customerStore";
import { getOrderByIdOrNumber, saveCustomOrder } from "@/lib/orderStore";
import { sendOrderConfirmationEmail, sendRefundConfirmationEmail } from "@/lib/emailService";
import { verifyCheckoutSession } from "@/lib/verifyCheckoutSession";

export async function POST(request: NextRequest) {
  const signature = request.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "Stripe signature is required." }, { status: 400 });
  if (!process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_WEBHOOK_SECRET.includes("placeholder")) {
    return NextResponse.json({ error: "Webhook verification is unavailable." }, { status: 503 });
  }
  let event: Stripe.Event;
  try {
    event = constructStripeWebhookEvent(await request.text(), signature);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }
  try {
    if (await isWebhookProcessed(event.id)) return NextResponse.json({ received: true, idempotent: true });
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const session = event.data.object;
        if (session.payment_status !== "paid") return NextResponse.json({ received: true, fulfilled: false });
        // Both webhook delivery and the return page use the same checked,
        // idempotent fulfillment path and the same download grant.
        const result = await verifyCheckoutSession(session.id);
        if (!result.ok) return result;
        const grant = await result.json();
        const email = session.customer_details?.email || session.customer_email;
        if (email) {
          const emailItems =
            Array.isArray(grant.grants) && grant.grants.length > 0
              ? grant.grants.map((g: { planTitle: string; price?: number }) => ({
                  title: g.planTitle,
                  price: g.price ?? session.amount_total! / 100 / grant.grants.length,
                  quantity: 1,
                }))
              : [{ title: grant.planTitle, price: session.amount_total! / 100, quantity: 1 }];

          await sendOrderConfirmationEmail({
            email,
            name: session.customer_details?.name || session.metadata?.customerName || "Customer",
            orderNumber: grant.orderNumber,
            amount: session.amount_total! / 100,
            items: emailItems,
            downloadToken: grant.downloadToken,
          });
        }
        break;
      }
      case "charge.refunded": {
        const charge = event.data.object;
        const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
        if (!intent) throw new Error("Refund has no payment intent.");
        const isFullRefund = Boolean(charge.refunded);
        const latestRefundId = charge.refunds?.data?.[0]?.id || null;
        const refundedAmount = charge.amount_refunded / 100;
        const sessions = await stripe.checkout.sessions.list({ payment_intent: intent, limit: 100 });
        for (const session of sessions.data) {
          if (isSupabaseConfigured()) {
            const { data: updatedOrders, error } = await supabaseAdmin
              .from("orders")
              .update({
                payment_status: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
                ...(isFullRefund ? { order_status: "CANCELLED" } : {}),
                refunded_amount: refundedAmount,
                stripe_payment_intent_id: intent,
                ...(latestRefundId ? { stripe_refund_id: latestRefundId } : {}),
                refund_status: "SUCCEEDED",
                updated_at: new Date().toISOString(),
              })
              .eq("payment_id", session.id)
              .select("id");
            if (error) throw error;

            // Only revoke grants on confirmed FULL refund
            if (isFullRefund && updatedOrders?.length) {
              for (const ord of updatedOrders) {
                await supabaseAdmin
                  .from("download_access")
                  .update({ expires_at: new Date().toISOString() })
                  .eq("order_id", ord.id);
              }
            }
          }
          const number = session.metadata?.orderNumber || session.client_reference_id;
          const localOrder = number ? getOrderByIdOrNumber(number) : null;
          if (localOrder?.payment_id === session.id) {
            saveCustomOrder({
              ...localOrder,
              payment_status: isFullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
              ...(isFullRefund ? { order_status: "CANCELLED" } : {}),
            });
          }
          const email = session.customer_details?.email || session.customer_email;
          if (email && isFullRefund) {
            await sendRefundConfirmationEmail({
              email,
              name: session.customer_details?.name || "Customer",
              orderNumber: number || session.id,
              refundAmount: refundedAmount,
            });
          }
        }
        break;
      }
      case "refund.updated":
      case "refund.failed": {
        const refund = event.data.object as Stripe.Refund;
        const intent = typeof refund.payment_intent === "string" ? refund.payment_intent : refund.payment_intent?.id;
        if (isSupabaseConfigured() && intent) {
          const status = (refund.status || "failed").toUpperCase();
          await supabaseAdmin
            .from("orders")
            .update({
              stripe_refund_id: refund.id,
              refund_status: status,
              updated_at: new Date().toISOString(),
            })
            .eq("stripe_payment_intent_id", intent);
        }
        break;
      }
      default:
        return NextResponse.json({ received: true });
    }
    await logWebhookEvent({ stripe_event_id: event.id, event_type: event.type, status: "PROCESSED", payload: { type: event.type } });
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed:", error);
    return NextResponse.json({ error: "Webhook processing failed. Retry required." }, { status: 500 });
  }
}
