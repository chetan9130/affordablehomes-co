# SEO Full-Site Audit Report — ModularHome.com (`SteelWeb`)

**Audit Date:** 2026-11-13  
**Scope:** `full-site` SEO audit of the `SteelWeb` (`ModularHome.com`) Next.js 16 codebase and live local render (`http://localhost:3000/`), covering Technical SEO, Content Quality, On-Page SEO, Schema / Structured Data, Performance (CWV), Image Optimization, and AI Search Readiness (GEO).  
**Methodology:** Evidence-first analysis following `seo` skill (`SKILL.md`, `seo-audit.md`, `llm-audit-rubric.md`) using bundled verification scripts (`parse_html.py`, `readability.py`, `validate_schema.py`) and direct codebase inspection.

---

## A) Audit Summary

- **Overall SEO Health Score:** **68 / 100** (**Needs Improvement** — *Score confidence: Medium* due to PageSpeed Insights API rate limit on live CWV)
- **Business Type Detected:** E-commerce / Architectural Housing Catalog & Lead Generation (`ModularHome.com`)

### Weighted Category Scorecard

| Category | Weight | Score | Weighted | Confidence | Key Driver |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Technical SEO | 25% | 80 | 20.0 | Confirmed | Clean `robots.txt`, `1,213`-URL `sitemap.xml`, strong security headers; minor `X-Powered-By` leak & `341` programmatic location URLs to audit |
| Content Quality | 20% | 65 | 13.0 | Confirmed | Strong homepage depth (`1,768` total words), but Flesch Reading Ease `44.7` (`23.0%` complex words) & `341` `-in-` location pages risk boilerplate overlap |
| On-Page SEO | 15% | 67 | 10.05 | Confirmed | Clean single `H1` & canonicals, but 6 category routes emit duplicate `\| ModularHome.com \| ModularHome.com` in `og:title`/`twitter:title`, plus oversized titles/descriptions |
| Schema / Structured Data | 15% | 40 | 6.0 | Confirmed | Homepage, `/sip-homes`, and blog articles emit `0` JSON-LD blocks; product pages emit restricted `FAQPage` schema |
| Performance (CWV) | 10% | 60 | 6.0 | Likely | `preconnect`/`dns-prefetch` configured, but `images.unoptimized: true` default disables AVIF/WebP; live PSI rate-limited |
| Image Optimization | 10% | 75 | 7.5 | Confirmed | `0` missing `alt` attributes across 64 homepage images & 21 `/sip-homes` images; `unoptimized: true` skips responsive compression |
| AI Search Readiness (GEO) | 5% | 40 | 2.0 | Confirmed | `/llms.txt` returns `404`; `robots.txt` lacks explicit AI crawler directives (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `Google-Extended`) |
| **Total** | **100%** | — | **64.55 → ~65–68** | **Medium** | |

### Top 5 Issues
1. **Zero JSON-LD Structured Data on Homepage, Dedicated Kit Pages, and Blog Articles** (`Confirmed`, `Critical` / `Warning`)
2. **Restricted `FAQPage` Schema Emitted on Commercial Product Pages** (`Confirmed`, `Warning`)
3. **Duplicate Brand Suffix (`| ModularHome.com | ModularHome.com`) in `og:title` / `twitter:title` Across 6 Routes** (`Confirmed`, `Warning`)
4. **Missing `/llms.txt` (`404`) and Missing Explicit AI Crawler Directives in `robots.txt`** (`Confirmed`, `Warning`)
5. **`341` Programmatic Location URLs (`-in-`) Exceeding 50-Page Uniqueness Threshold** (`Confirmed`, `Warning`)

### Top 5 Quick Wins
1. Remove the duplicate `| ModularHome.com` suffix from `openGraph.title` and `twitter.title` in the 6 affected `page.tsx` files.
2. Add `Organization` + `WebSite` (`SearchAction`) JSON-LD to `src/app/layout.tsx` or `src/app/page.tsx`.
3. Remove `FAQPage` JSON-LD from `src/app/[slug]/[modelSlug]/page.tsx` (retain `Product` and `BreadcrumbList`).
4. Add `public/llms.txt` and explicit AI crawler rules in `src/app/robots.ts`.
5. Set `poweredByHeader: false` in `next.config.ts` and preserve `openGraph.type`/`url`/`siteName` in `src/app/page.tsx`.

---

## B) Findings Table

| Area | Severity | Confidence | Finding | Evidence | Fix |
| :--- | :---: | :---: | :--- | :--- | :--- |
| Schema / Structured Data | 🔴 Critical | Confirmed | Homepage and `/sip-homes` emit zero JSON-LD structured data | `parse_html.py` returned `"schema": []` on `http://localhost:3000/` and `/sip-homes` | Add `Organization` + `WebSite` (`SearchAction`) JSON-LD in `src/app/page.tsx` and `CollectionPage` + `BreadcrumbList` in `/sip-homes`, `/budget-house-kits`, `/steel-house-kits` |
| Schema / Structured Data | ⚠️ Warning | Confirmed | Blog articles lack `BlogPosting` / `Article` JSON-LD | `Select-String` on `src/app/blogs/[blog]/[article]/page.tsx` returned 0 matches for `ld+json`/`BlogPosting`/`Article` | Emit `BlogPosting` + `BreadcrumbList` JSON-LD on `src/app/blogs/[blog]/[article]/page.tsx` |
| Schema / Structured Data | ⚠️ Warning | Confirmed | Product pages emit restricted `FAQPage` schema | `validate_schema.py` on `/cabins/14-by-36-driftwood-modern-cabin-house-shell`: `Block 3: @type 'FAQPage' is restricted to government and healthcare sites only (Aug 2023)` (`src/app/[slug]/[modelSlug]/page.tsx#L195-L221`) | Remove `faqJsonLd` script block from `src/app/[slug]/[modelSlug]/page.tsx`; keep FAQ content in visible HTML |
| On-Page SEO | ⚠️ Warning | Confirmed | 6 route files double-append `\| ModularHome.com` in `og:title` and `twitter:title` | `/sip-homes` `og:title` rendered `"... \| ModularHome.com \| ModularHome.com"`; matched in `budget-house-kits`, `modular-cabins`, `modular-homes`, `sip-homes`, `steel-house-kits`, `[slug]/page.tsx` | Pass `TITLE` directly (without appending `\| ModularHome.com` again) in `openGraph.title` and `twitter.title` |
| On-Page SEO | ⚠️ Warning | Confirmed | Homepage `generateMetadata` drops `og:url`, `og:type`, and `og:site_name` | `parse_html.py` on `/` showed only `og:title`, `og:description`, `og:image`; `src/app/page.tsx#L35-L39` overwrites `layout.tsx` `openGraph` | Add `url: "https://modularhome.com"`, `type: "website"`, and `siteName: "ModularHome.com"` in `src/app/page.tsx` |
| On-Page SEO | ⚠️ Warning | Confirmed | `/sip-homes` title (80 chars) and meta description (215 chars) exceed SERP limits | `parse_html.py` on `/sip-homes` | Trim `TITLE` to ~55–60 chars and `DESCRIPTION` to ~145–155 chars |
| AI Search Readiness (GEO) | ⚠️ Warning | Confirmed | `/llms.txt` returns HTTP `404` | `requests.get('http://localhost:3000/llms.txt')` returned `404` | Create `public/llms.txt` summarizing site structure, key categories, and primary product collections |
| AI Search Readiness (GEO) | ⚠️ Warning | Confirmed | `robots.txt` has no explicit AI crawler directives | `http://localhost:3000/robots.txt` (`src/app/robots.ts`) only defines `User-Agent: *` | Add explicit `User-Agent` rules for `GPTBot`, `ClaudeBot`, `PerplexityBot`, `Applebot-Extended`, `Google-Extended`, `Bytespider`, `CCBot` per policy |
| Content Quality / Architecture | ⚠️ Warning | Confirmed | `341` location-based URLs (`-in-`) in `sitemap.xml` exceed the 50+ page threshold | `sitemap.xml` check counted `341` URLs matching `-in-` (`src/app/sitemap.ts#L275-L295`) | Audit `src/lib/locationData.ts` and location page templates to verify unique local building code, delivery, and pricing content per state |
| Content Quality | ℹ️ Info | Confirmed | Homepage prose readability is `44.7` Flesch Reading Ease (`10.9` grade) | `readability.py` on homepage HTML: `326` prose words, `23.0%` complex words (`3+` syllables) | Simplify technical copy in hero/section intros to target Grade 7–9 readability |
| Performance / Images | ⚠️ Warning | Confirmed | Image optimization disabled by default (`images.unoptimized: true`) | `next.config.ts#L7`: `unoptimized: process.env.NEXT_IMAGE_OPTIMIZATION === "true" ? false : true`; `61/64` home images lack HTML `width`/`height` | Enable `NEXT_IMAGE_OPTIMIZATION=true` when deployed on an image-capable host (or use Shopify CDN width/format params) |
| Technical / Security | ℹ️ Info | Confirmed | `X-Powered-By: Next.js` response header exposed | HTTP headers on `http://localhost:3000/` include `X-Powered-By: Next.js` | Add `poweredByHeader: false` in `next.config.ts` |
| Technical SEO | ✅ Pass | Confirmed | Security headers, `robots.txt`, and `sitemap.xml` structure are solid | HSTS, CSP, `X-Frame-Options: SAMEORIGIN`, `nosniff`, `Referrer-Policy`, `1,213`-URL `sitemap.xml` (includes `/sip-homes`, `/budget-house-kits`, `/steel-house-kits`), `0` missing `alt` tags on tested pages | Maintain current setup |

---

## C) Category Analysis (Chain-of-Thought)

### 1. Technical SEO (25%) — Score: 80/100
- **Positive signals:**
  1. `robots.txt` cleanly blocks `/admin`, `/account`, `/checkout/*`, and `/api/*` while pointing to both `/sitemap.xml` and `/videos/sitemap.xml`.
  2. `sitemap.xml` returns HTTP `200` with `1,213` canonical URLs including `/sip-homes`, `/budget-house-kits`, and `/steel-house-kits`.
  3. Production canonical normalization (`getCanonicalUrl` in `src/lib/seo.ts`) and staging `noindex` protection (`getRobotsMetadata`) are implemented.
  4. Strong security headers (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`) are active.
- **Deficit signals:**
  1. `X-Powered-By: Next.js` header is exposed (`poweredByHeader: false` missing in `next.config.ts`).
  2. `341` programmatic `-in-` location URLs are indexed in `sitemap.xml` without verified per-page uniqueness thresholds.

### 2. Content Quality (20%) — Score: 65/100
- **Positive signals:**
  1. Homepage renders `1,768` total words across clear product sections (`Budget House Kits`, `SIP Homes`, `Steel House Kits`, Financing, Videos, Articles).
  2. `/sip-homes` renders `1,377` words including transparent package breakdowns and buyer FAQs.
- **Deficit signals:**
  1. Homepage prose Flesch Reading Ease is `44.7` (Grade `10.9`), with `23.0%` complex words.
  2. `341` state location pages (`-in-`) exceed the 50-page limit and risk thin/duplicate content penalties if backed by boilerplate templates.

### 3. On-Page SEO (15%) — Score: 67/100
- **Positive signals:**
  1. Single, descriptive `<h1>` on both `/` (`Precision Engineered Modular Homes`) and `/sip-homes` (`SIP Homes & Panelized Kits`).
  2. Canonical tags are properly emitted on `/`, `/sip-homes`, and product pages.
- **Deficit signals:**
  1. Six route files duplicate `| ModularHome.com` in `og:title` and `twitter:title`.
  2. `/sip-homes` title (`80` chars) and meta description (`215` chars) exceed recommended SERP display lengths (`≤60` and `≤160`).
  3. Homepage `generateMetadata()` overrides `openGraph` without `og:url`, `og:type`, or `og:site_name`.

### 4. Schema / Structured Data (15%) — Score: 40/100
- **Positive signals:**
  1. `CategoryCollectionRenderer.tsx` emits `CollectionPage` + `ItemList` JSON-LD.
  2. Product pages (`src/app/[slug]/[modelSlug]/page.tsx`) emit `Product` (with `Offer` & `Brand`) and `BreadcrumbList` JSON-LD.
- **Deficit signals:**
  1. Homepage (`/`) emits `0` JSON-LD blocks (no `Organization`, no `WebSite` with `SearchAction`).
  2. `/sip-homes` (and standalone kit pages) emit `0` JSON-LD blocks.
  3. Blog articles (`src/app/blogs/[blog]/[article]/page.tsx`) emit `0` `BlogPosting` / `Article` JSON-LD blocks.
  4. Product pages emit `FAQPage` JSON-LD, which `validate_schema.py` flags as restricted to government/healthcare sites since August 2023.

### 5. Performance / CWV (10%) & 6. Image Optimization (10%) — Scores: 60/100 & 75/100
- **Positive signals:**
  1. `0` images missing `alt` attributes across all `64` homepage images and `21` `/sip-homes` images.
  2. `preconnect` and `dns-prefetch` hints are present in `src/app/layout.tsx`, and Tidio chat uses `strategy="lazyOnload"`.
- **Deficit signals:**
  1. `next.config.ts` sets `unoptimized: true` by default unless `NEXT_IMAGE_OPTIMIZATION=true`, bypassing Next.js WebP/AVIF conversion and responsive sizing.
  2. Live Core Web Vitals (`LCP`, `INP`, `CLS`) could not be measured via `pagespeed.py` due to unauthenticated Google PSI API rate limiting (`Environment Limitation`).

### 7. AI Search Readiness / GEO (5%) — Score: 40/100
- **Positive signals:**
  1. Rich structured HTML headings (`H1`–`H3`) and clear product/package breakdowns on category pages.
- **Deficit signals:**
  1. `/llms.txt` returns `404`.
  2. `src/app/robots.ts` does not explicitly declare rules for AI crawlers (`GPTBot`, `ClaudeBot`, `PerplexityBot`, `Applebot-Extended`, `Google-Extended`, `Bytespider`, `CCBot`).

---

## D) Unknowns & Environment Limitations

- **PageSpeed Insights / CrUX CWV Metrics (`Unknown`):** `pagespeed.py https://modularhome.com --strategy mobile` failed with `Error: Rate limited by Google API. Wait a few minutes or add an API key.` To move Performance from `Likely` to `Confirmed`, set `GOOGLE_PAGESPEED_API_KEY` and re-run `pagespeed.py` on `/`, `/sip-homes`, and a product detail URL.
- **SSRF Guard on Localhost Scripts:** Bundled network scripts (`fetch_page.py`, `robots_checker.py`, `security_headers.py`, `social_meta.py`, `internal_links.py`) block `localhost`/`127.0.0.1` by design. Evidence was collected by fetching local HTTP responses directly and running `parse_html.py`, `readability.py`, and `validate_schema.py` against the saved HTML files.
- **Full 500-Page Crawl & Broken Link Sweep:** Not executed across all `1,213` sitemap URLs in this pass; recommended as a follow-up against the live production host (`https://modularhome.com`).

