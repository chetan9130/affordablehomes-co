# SEO Action Plan — ModularHome.com (`SteelWeb`)

**Generated:** 2026-11-13  
**Source Audit:** [FULL-AUDIT-REPORT.md](./FULL-AUDIT-REPORT.md)

---

## 1. Immediate Blockers (Fix Immediately)

1. **Add Core JSON-LD Structured Data (`Organization`, `WebSite`, `CollectionPage`, `BlogPosting`)**
   - **Impact:** Critical (Rich results eligibility, brand entity graph, site search box)
   - **Effort:** Low–Medium
   - **Files:**
     - `src/app/layout.tsx` or `src/app/page.tsx`: Add `Organization` + `WebSite` (with `SearchAction` pointing to `/collections/all?q={search_term_string}`).
     - `src/app/sip-homes/page.tsx`, `src/app/budget-house-kits/page.tsx`, `src/app/steel-house-kits/page.tsx`: Add `CollectionPage` + `BreadcrumbList` JSON-LD (matching `CategoryCollectionRenderer.tsx`).
     - `src/app/blogs/[blog]/[article]/page.tsx`: Add `BlogPosting` + `BreadcrumbList` JSON-LD.

---

## 2. Quick Wins (High Impact, Low Effort — Fix Within 1 Week)

2. **Fix Duplicate `| ModularHome.com | ModularHome.com` in `og:title` and `twitter:title`**
   - **Impact:** High (Prevents truncated/spammy social & search previews)
   - **Effort:** Low (5–10 mins)
   - **Files:**
     - `src/app/sip-homes/page.tsx` (lines 46, 60)
     - `src/app/budget-house-kits/page.tsx` (lines 54, 68)
     - `src/app/steel-house-kits/page.tsx` (lines 52, 66)
     - `src/app/modular-homes/page.tsx` (lines 46, 60)
     - `src/app/modular-cabins/page.tsx` (lines 44, 58)
     - `src/app/[slug]/page.tsx` (lines 132, 140)
   - **Fix:** Remove the extra `| ModularHome.com` concatenation when `TITLE` already includes it.

3. **Remove Restricted `FAQPage` JSON-LD from Commercial Product Pages**
   - **Impact:** Medium–High (Schema compliance with Google's Aug 2023 policy)
   - **Effort:** Low
   - **File:** `src/app/[slug]/[modelSlug]/page.tsx` (lines 194–221)
   - **Fix:** Remove `faqJsonLd` script injection while keeping visible HTML FAQ accordions intact.

4. **Preserve `og:url`, `og:type`, and `og:site_name` on Homepage**
   - **Impact:** Medium
   - **Effort:** Low
   - **File:** `src/app/page.tsx` (`generateMetadata`)
   - **Fix:** Include `url: "https://modularhome.com"`, `type: "website"`, and `siteName: "ModularHome.com"` inside `openGraph`, and always set `alternates.canonical` fallback to `https://modularhome.com`.

5. **Shorten `/sip-homes` Title & Meta Description**
   - **Impact:** Medium (Prevents SERP truncation)
   - **Effort:** Low
   - **File:** `src/app/sip-homes/page.tsx`
   - **Fix:** Trim `TITLE` to `≤ 60` chars (e.g., `"SIP Homes & Panelized Kits | ModularHome.com"`) and `DESCRIPTION` to `145–155` chars.

6. **Create `public/llms.txt` & Add Explicit AI Crawler Rules in `robots.ts`**
   - **Impact:** Medium (AI Search / GEO readiness)
   - **Effort:** Low
   - **Files:** `public/llms.txt` (new), `src/app/robots.ts`
   - **Fix:** Add a concise `llms.txt` directory and explicitly declare `Allow` / `Disallow` policy for `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Applebot-Extended`, `Google-Extended`, `Bytespider`, and `CCBot`.

7. **Disable `X-Powered-By` Header**
   - **Impact:** Low (Security / hygiene)
   - **Effort:** Low
   - **File:** `next.config.ts`
   - **Fix:** Add `poweredByHeader: false`.

---

## 3. Strategic Improvements (Fix Within 1 Month)

8. **Audit the `341` Programmatic Location Pages (`-in-` in `sitemap.xml`)**
   - **Impact:** High (Protects against thin/scaled-content penalties)
   - **Effort:** Medium–High
   - **Files:** `src/lib/locationData.ts`, `src/app/[slug]/page.tsx`, `src/app/sitemap.ts`
   - **Fix:** Ensure each state page contains substantial state-specific content (local snow/wind load codes, delivery logistics, state modular certification rules, regional pricing) or consolidate low-value combinations (`noindex` thin variants).

9. **Enable Image Optimization (`NEXT_IMAGE_OPTIMIZATION=true` or CDN Sizing)**
   - **Impact:** High (LCP & bandwidth savings across 64+ homepage images)
   - **Effort:** Medium
   - **File:** `next.config.ts`
   - **Fix:** Test enabling `unoptimized: false` in production or append Shopify CDN `&width=...&format=webp` transforms in `normalizeImageUrl()`.

10. **Verify Live Core Web Vitals & Broken Links Against Production**
    - **Impact:** Medium–High
    - **Effort:** Low (once PSI API key is set)
    - **Commands:**
      ```bash
      python .agent/skills/seo/scripts/pagespeed.py https://modularhome.com --strategy mobile
      python .agent/skills/seo/scripts/broken_links.py https://modularhome.com --workers 5
      python .agent/skills/seo/scripts/internal_links.py https://modularhome.com --depth 2 --max-pages 50
      ```

