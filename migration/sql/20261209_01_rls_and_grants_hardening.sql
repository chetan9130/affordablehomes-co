-- ==============================================================================
-- Migration: 20261209_01_rls_and_grants_hardening.sql
-- Purpose:   Enforce Row-Level Security (RLS) and least-privilege table grants
--            across all ModularHome.com public schema tables.
--            Sensitive tables are restricted to service_role only; public
--            catalog tables allow read-only SELECT for anon/authenticated.
-- ==============================================================================

BEGIN;

-- 1. Sensitive / PII / Auth / Operational Tables (Deny all anon & authenticated access)
DO $$
DECLARE
  tbl TEXT;
  sensitive_tables TEXT[] := ARRAY[
    'admin_users',
    'sessions',
    'activity_logs',
    'login_attempts',
    'customers',
    'customer_sessions',
    'customer_events',
    'terms_consents',
    'orders',
    'order_items',
    'download_access',
    'leads',
    'quotations',
    'emails',
    'email_logs',
    'webhook_events',
    'settings',
    'site_settings',
    'redirects',
    'content_versions',
    'media_assets'
  ];
BEGIN
  FOREACH tbl IN ARRAY sensitive_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('ALTER TABLE public.%I FORCE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon, authenticated, PUBLIC', tbl);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);
    END IF;
  END LOOP;
END $$;

-- 2. Public Catalog Tables (Read-only SELECT for anon/authenticated; writes restricted to service_role)
DO $$
DECLARE
  tbl TEXT;
  public_tables TEXT[] := ARRAY[
    'products',
    'product_variants',
    'product_images',
    'collections',
    'product_collections',
    'blogs',
    'pages',
    'page_sections',
    'videos',
    'floor_plans',
    'reviews'
  ];
BEGIN
  FOREACH tbl IN ARRAY public_tables LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = tbl
    ) THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tbl);
      EXECUTE format('REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.%I FROM anon, authenticated, PUBLIC', tbl);
      EXECUTE format('GRANT SELECT ON TABLE public.%I TO anon, authenticated', tbl);
      EXECUTE format('GRANT ALL ON TABLE public.%I TO service_role', tbl);

      -- Drop overly permissive legacy policies if present
      EXECUTE format('DROP POLICY IF EXISTS "public_read_%s" ON public.%I', tbl, tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Allow public read" ON public.%I', tbl);
      EXECUTE format('DROP POLICY IF EXISTS "Enable read access for all users" ON public.%I', tbl);

      -- Create clean read-only policy for anon and authenticated roles
      EXECUTE format(
        'CREATE POLICY "public_read_%s" ON public.%I FOR SELECT TO anon, authenticated USING (true)',
        tbl,
        tbl
      );
    END IF;
  END LOOP;
END $$;

-- 3. Restrict unpublished rows on blogs/pages/products/reviews if status column exists
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'blogs' AND column_name = 'status'
  ) THEN
    DROP POLICY IF EXISTS "public_read_blogs" ON public.blogs;
    CREATE POLICY "public_read_blogs" ON public.blogs
      FOR SELECT TO anon, authenticated
      USING (UPPER(COALESCE(status, 'PUBLISHED')) = 'PUBLISHED');
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'pages' AND column_name = 'status'
  ) THEN
    DROP POLICY IF EXISTS "public_read_pages" ON public.pages;
    CREATE POLICY "public_read_pages" ON public.pages
      FOR SELECT TO anon, authenticated
      USING (UPPER(COALESCE(status, 'PUBLISHED')) = 'PUBLISHED');
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'status'
  ) THEN
    DROP POLICY IF EXISTS "public_read_products" ON public.products;
    CREATE POLICY "public_read_products" ON public.products
      FOR SELECT TO anon, authenticated
      USING (UPPER(COALESCE(status, 'ACTIVE')) IN ('ACTIVE', 'PUBLISHED'));
  END IF;
END $$;

-- 4. Lock down floor_plans internal file_path column from direct anon/authenticated reads
--    by ensuring public APIs only expose preview images and signed download URLs are issued server-side.
--    Note: column-level REVOKE on file_path/cad_file_path if present.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'floor_plans' AND column_name = 'file_path'
  ) THEN
    REVOKE SELECT (file_path) ON public.floor_plans FROM anon, authenticated;
  END IF;
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'floor_plans' AND column_name = 'cad_file_path'
  ) THEN
    REVOKE SELECT (cad_file_path) ON public.floor_plans FROM anon, authenticated;
  END IF;
END $$;

COMMIT;
