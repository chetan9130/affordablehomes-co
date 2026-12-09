-- ==============================================================================
-- Migration: 20261209_02_payments_refunds_and_private_downloads.sql
-- Purpose:   1. Persist Stripe PaymentIntent and Refund reconciliation fields
--               on orders.
--            2. Enforce one download_access grant per (order_id, floor_plan_id)
--               under concurrent fulfillment retries.
--            3. Create private Supabase Storage bucket for paid PDFs/CAD files.
--            4. Provide read-only diagnostic views for missing grants & refund
--               mismatches.
-- ==============================================================================

BEGIN;

-- 1. Order payment & refund tracking columns
ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS stripe_payment_intent_id TEXT,
  ADD COLUMN IF NOT EXISTS stripe_refund_id TEXT,
  ADD COLUMN IF NOT EXISTS refund_status TEXT,
  ADD COLUMN IF NOT EXISTS refunded_amount NUMERIC(12, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS refund_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_stripe_payment_intent_id
  ON public.orders (stripe_payment_intent_id)
  WHERE stripe_payment_intent_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_stripe_refund_id
  ON public.orders (stripe_refund_id)
  WHERE stripe_refund_id IS NOT NULL;

-- 2. Enforce idempotent uniqueness per (order_id, floor_plan_id) on download_access
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'download_access'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conname = 'download_access_order_plan_unique'
    ) THEN
      ALTER TABLE public.download_access
        ADD CONSTRAINT download_access_order_plan_unique
        UNIQUE (order_id, floor_plan_id);
    END IF;
  END IF;
END $$;

-- 3. Private storage bucket for paid architectural PDFs and CAD packages
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'private-floor-plans',
  'private-floor-plans',
  false,
  52428800,
  ARRAY['application/pdf', 'application/zip', 'application/x-zip-compressed', 'application/acad', 'application/octet-stream']
)
ON CONFLICT (id) DO UPDATE SET public = false;

-- 4. Read-only diagnostic view: historical paid orders with missing download grants
CREATE OR REPLACE VIEW public.admin_paid_orders_missing_grants
WITH (security_invoker = true) AS
SELECT
  o.id AS order_id,
  o.order_number,
  o.customer_email,
  o.total_amount,
  o.payment_id,
  o.created_at,
  COUNT(oi.id) AS expected_items,
  COUNT(da.id) AS existing_grants
FROM public.orders o
LEFT JOIN public.order_items oi ON oi.order_id = o.id
LEFT JOIN public.download_access da ON da.order_id = o.id
WHERE o.payment_status = 'PAID'
  AND COALESCE(o.order_status, '') <> 'CANCELLED'
GROUP BY o.id, o.order_number, o.customer_email, o.total_amount, o.payment_id, o.created_at
HAVING COUNT(da.id) < GREATEST(COUNT(oi.id), 1);

REVOKE ALL ON public.admin_paid_orders_missing_grants FROM anon, authenticated, PUBLIC;
GRANT SELECT ON public.admin_paid_orders_missing_grants TO service_role;

-- 5. Read-only diagnostic view: refunded orders with missing Stripe refund ID or unrevoked grants
CREATE OR REPLACE VIEW public.admin_refund_mismatches
WITH (security_invoker = true) AS
SELECT
  o.id AS order_id,
  o.order_number,
  o.payment_status,
  o.order_status,
  o.total_amount,
  o.refunded_amount,
  o.stripe_payment_intent_id,
  o.stripe_refund_id,
  o.refund_status,
  COUNT(da.id) FILTER (WHERE da.expires_at > NOW()) AS active_grants_remaining
FROM public.orders o
LEFT JOIN public.download_access da ON da.order_id = o.id
WHERE o.payment_status IN ('REFUNDED', 'PARTIALLY_REFUNDED')
GROUP BY o.id
HAVING
  o.stripe_refund_id IS NULL
  OR (o.payment_status = 'REFUNDED' AND COUNT(da.id) FILTER (WHERE da.expires_at > NOW()) > 0);

REVOKE ALL ON public.admin_refund_mismatches FROM anon, authenticated, PUBLIC;
GRANT SELECT ON public.admin_refund_mismatches TO service_role;

COMMIT;
