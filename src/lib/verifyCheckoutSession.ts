import { NextResponse } from "next/server";
import crypto from "crypto";
import { stripe, isStripeConfigured } from "@/lib/stripe";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { getOrderByIdOrNumber, saveCustomOrder } from "@/lib/orderStore";
import { getPublicFloorPlanBySlug } from "@/lib/publicData";

function failure(message: string, code: string, status: number) {
  return NextResponse.json({ success: false, error: { message, code } }, { status });
}

export interface FulfilledGrant {
  planId: string;
  planTitle: string;
  downloadToken: string;
  downloadUrl: string;
  expiresAt: string;
  price?: number;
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
    const rawPlanSlugs = (session.metadata?.planSlugs || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const primarySlug =
      session.metadata?.primaryPlanSlug ||
      session.metadata?.planSlug ||
      session.metadata?.floorPlanId ||
      rawPlanSlugs[0];

    if (!orderNumber || !primarySlug || session.amount_total == null || session.currency !== "usd") {
      return failure("Checkout is missing order details.", "INVALID_ORDER", 400);
    }

    const secret = process.env.STRIPE_SECRET_KEY || process.env.STRIPE_API_KEY;
    if (!secret) return failure("Payment verification is unavailable.", "PAYMENT_UNAVAILABLE", 503);

    const defaultExpiresAt = new Date((session.created + 7 * 24 * 60 * 60) * 1000).toISOString();
    const amountPaid = session.amount_total / 100;
    const paymentIntentId =
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id || null;

    // Resolve all purchased plan slugs/items
    const candidateSlugs = rawPlanSlugs.length > 0 ? Array.from(new Set(rawPlanSlugs)) : [primarySlug];
    const resolvedPlans: Array<{ id: string; title: string; filePath: string; price?: number }> = [];
    for (const slug of candidateSlugs) {
      const plan = await getPublicFloorPlanBySlug(slug);
      if (plan?.filePath) {
        resolvedPlans.push({
          id: plan.id,
          title: plan.title,
          filePath: plan.filePath,
          price: Number(plan.salePrice ?? plan.price) || undefined,
        });
      }
    }

    if (resolvedPlans.length === 0) {
      return failure("The purchased file is unavailable. Please contact support.", "FILE_UNAVAILABLE", 404);
    }

    const makeToken = (planId: string, isSingle: boolean) =>
      crypto
        .createHmac("sha256", secret)
        .update(isSingle ? `download:${sessionId}` : `download:${sessionId}:${planId}`)
        .digest("hex");

    const fulfilledGrants: FulfilledGrant[] = [];

    if (isSupabaseConfigured()) {
      const { data: order, error: orderError } = await supabaseAdmin
        .from("orders")
        .select("id, order_number, customer_email, total_amount, payment_status, order_status")
        .eq("payment_id", sessionId)
        .maybeSingle();
      if (orderError) throw orderError;
      if (!order || order.order_number !== orderNumber || Math.round(Number(order.total_amount) * 100) !== session.amount_total) {
        return failure("Checkout does not match the recorded order.", "ORDER_MISMATCH", 409);
      }
      if (order.payment_status === "REFUNDED" || order.order_status === "CANCELLED") {
        return failure("This order no longer has download access.", "ACCESS_REVOKED", 403);
      }

      const updateFields: Record<string, unknown> = {
        payment_status: "PAID",
        order_status: "COMPLETED",
        updated_at: new Date().toISOString(),
      };
      if (paymentIntentId) {
        updateFields.stripe_payment_intent_id = paymentIntentId;
      }

      const { error: updateError } = await supabaseAdmin
        .from("orders")
        .update(updateFields)
        .eq("id", order.id)
        .neq("payment_status", "REFUNDED")
        .neq("order_status", "CANCELLED");
      if (updateError) throw updateError;

      // Also check order_items in DB to ensure every paid item receives a grant
      const { data: dbOrderItems } = await supabaseAdmin
        .from("order_items")
        .select("floor_plan_id, price, floor_plans(id, slug, title, file_path)")
        .eq("order_id", order.id);

      const targetPlans: Array<{ id: string; title: string; filePath: string; price?: number }> = [];
      const seenPlanIds = new Set<string>();

      if (Array.isArray(dbOrderItems) && dbOrderItems.length > 0) {
        for (const item of dbOrderItems as any[]) {
          const fp = Array.isArray(item.floor_plans) ? item.floor_plans[0] : item.floor_plans;
          const pid = fp?.id || item.floor_plan_id;
          if (pid && !seenPlanIds.has(pid)) {
            seenPlanIds.add(pid);
            targetPlans.push({
              id: pid,
              title: fp?.title || "Architectural Floor Plan",
              filePath: fp?.file_path || "",
              price: Number(item.price) || undefined,
            });
          }
        }
      }

      for (const rp of resolvedPlans) {
        if (!seenPlanIds.has(rp.id)) {
          seenPlanIds.add(rp.id);
          targetPlans.push(rp);
        }
      }

      const isSingle = targetPlans.length === 1;

      const { data: existingGrants, error: grantError } = await supabaseAdmin
        .from("download_access")
        .select("floor_plan_id, download_token:token, expires_at")
        .eq("order_id", order.id)
        .order("created_at", { ascending: true });
      if (grantError) throw grantError;

      const existingByPlan = new Map<string, { download_token: string; expires_at: string }>();
      for (const g of existingGrants || []) {
        if (g.floor_plan_id) existingByPlan.set(g.floor_plan_id, g);
      }

      for (const plan of targetPlans) {
        const existing = existingByPlan.get(plan.id);
        if (existing) {
          fulfilledGrants.push({
            planId: plan.id,
            planTitle: plan.title,
            downloadToken: existing.download_token,
            downloadUrl: `/api/downloads/${existing.download_token}`,
            expiresAt: existing.expires_at,
            price: plan.price,
          });
        } else {
          const token = makeToken(plan.id, isSingle);
          const { error: upsertErr } = await supabaseAdmin.from("download_access").upsert(
            {
              order_id: order.id,
              customer_email: order.customer_email,
              token,
              floor_plan_id: plan.id,
              expires_at: defaultExpiresAt,
              download_count: 0,
              max_downloads: 5,
            },
            { onConflict: "token", ignoreDuplicates: true }
          );
          if (upsertErr) throw upsertErr;
          fulfilledGrants.push({
            planId: plan.id,
            planTitle: plan.title,
            downloadToken: token,
            downloadUrl: `/api/downloads/${token}`,
            expiresAt: defaultExpiresAt,
            price: plan.price,
          });
        }
      }
    } else {
      const order = getOrderByIdOrNumber(orderNumber);
      if (!order || order.payment_id !== sessionId || Math.round(order.total_amount * 100) !== session.amount_total) {
        return failure("Checkout does not match the recorded order.", "ORDER_MISMATCH", 409);
      }
      if (order.payment_status === "REFUNDED" || order.order_status === "CANCELLED") {
        return failure("This order no longer has download access.", "ACCESS_REVOKED", 403);
      }

      const isSingle = resolvedPlans.length === 1;
      const existingGrants = Array.isArray(order.download_access) ? [...order.download_access] : [];

      for (const plan of resolvedPlans) {
        const token = makeToken(plan.id, isSingle);
        const existing = existingGrants.find(
          (g) => g.download_token === token || (isSingle && existingGrants.length > 0 && g === existingGrants[0])
        );
        if (existing) {
          fulfilledGrants.push({
            planId: plan.id,
            planTitle: existing.title || plan.title,
            downloadToken: existing.download_token,
            downloadUrl: `/api/downloads/${existing.download_token}`,
            expiresAt: existing.expires_at,
            price: plan.price,
          });
        } else {
          existingGrants.push({
            id: token,
            download_token: token,
            expires_at: defaultExpiresAt,
            download_count: 0,
            max_downloads: 5,
            file_path: plan.filePath,
            title: plan.title,
          });
          fulfilledGrants.push({
            planId: plan.id,
            planTitle: plan.title,
            downloadToken: token,
            downloadUrl: `/api/downloads/${token}`,
            expiresAt: defaultExpiresAt,
            price: plan.price,
          });
        }
      }

      saveCustomOrder({
        ...order,
        payment_status: "PAID",
        order_status: "COMPLETED",
        download_access: existingGrants,
      });
    }

    const primary = fulfilledGrants[0];
    return NextResponse.json(
      {
        success: true,
        verified: true,
        downloadToken: primary.downloadToken,
        downloadUrl: primary.downloadUrl,
        orderNumber,
        planTitle: primary.planTitle,
        expiresAt: primary.expiresAt,
        amountPaid,
        grants: fulfilledGrants,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Payment verification failed:", error);
    return failure("Unable to verify or fulfill this payment. Please try again.", "UNVERIFIED", 502);
  }
}
