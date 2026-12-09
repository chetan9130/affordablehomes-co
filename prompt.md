Implement the fixes in ModularHome-Final-Technical-Review.pdf in the ModularHome.com repository. The stack is Next.js App Router, TypeScript, Supabase, Stripe, and Vercel.

Read the review and repository instructions first. Inspect the current code, migrations, environment variable names, and test setup. Treat the review as a starting point and verify each finding against the current branch. Implement and test the fixes. Preserve existing data, public URLs, redirects, and supported checkout and admin workflows.

Use local or staging services and Stripe test mode for verification. Keep production read-only during this task. Prepare versioned migrations and document any production settings, credential rotations, data cleanup, or deployment steps that require the owner. Report secret names only.

PHASE 1 — Security and configuration

1. Require the appropriate admin permission on manual YouTube sync and fetch-url routes. Verify the WebSub HMAC against the raw request body before processing notifications. Validate the channel and video IDs, fetch canonical video data from YouTube, and deduplicate imports. Reject empty or unverified notifications without triggering sync.
2. Replace sanitizeHtmlContent with a maintained allow-list sanitizer. Protect existing blog posts at render time and sanitize imported content. Escape titles and safely serialize JSON-LD. Return a real 404 for unknown blog slugs.
3. Remove the default admin password login path, hardcoded secrets, and Supabase JWT fallback. Require dedicated secrets for admin sessions, customer sessions, product sync, and cron. Protect both cron endpoints with a Bearer header and fail closed when configuration is missing. Move the YouTube API key to server-only environment configuration.
4. Review Supabase RLS and table grants. Add migrations that restrict sensitive tables to intended access while preserving legitimate catalog reads and server operations. Remove the privileged client's anon-key fallback. Verify access using the roles the application actually uses.
5. Identify tracked src/data/custom_*.json files. Preserve records that need migration through a secure, repeatable import, then remove tracked sensitive files and correct .gitignore. Document credential rotation, old session invalidation, and any Git history cleanup separately.

PHASE 2 — Refunds, checkout, and paid downloads

6. Repair admin refunds. Resolve the Stripe PaymentIntent from the stored Checkout Session for existing orders and persist it for new orders. Verify that the payment belongs to the order. Use idempotency, store the Stripe refund ID, and reconcile refund status via verified webhooks. Only mark a full order REFUNDED and revoke its grants after Stripe confirms success. Handle pending and failed refunds explicitly. Preserve supported partial-refund behavior and report existing mismatches for review.
7. Repair multi-plan fulfillment. Use one shared, idempotent fulfillment path for verified payment events and checkout confirmation. Create one grant per paid plan order item and show each item in the confirmation email. Enforce uniqueness at the database level and account for concurrent retries. Provide a read-only way to identify historical paid orders with missing grants.
8. Store paid PDFs and CAD files in a private bucket and remove internal file paths from public API responses. Authorize downloads against the order, grant, expiry, and download limit. Enforce the remaining-use check under concurrent requests. Issue short-lived signed URLs and keep public previews separate.

PHASE 3 — Persistence, performance, SEO, and remaining findings

9. Move runtime JSON writes to Supabase and uploads to Storage. Replace silent save failures with actionable errors. Make settings updates preserve omitted fields and handle intentional clears. Make the floor-plan form upload the actual file and show success only after the server confirms it. Make quote submission fail visibly when the database write fails.
10. Add server-side pagination, search, and filtering to large lists, starting with admin products and the public product API. Update callers as needed. Select only the fields each view needs, keep large video data out of client bundles, and cache public reads where appropriate. Invalidate affected data after admin edits. Measure admin products, the product API, /blogs, and /collections before and after where possible.
11. Make /videos/sitemap.xml serve a valid sitemap index. Remove the internal QA report from public access and sitemap output. Preserve established public URLs and canonical behavior.
12. Address the remaining review findings. Enforce admin roles per route with deny-by-default permissions, make sessions revocable, count invalid 2FA attempts, and apply rate limits and relevant spam protection to forms, checkout, and chat. Keep AI system messages server-controlled. Restrict OAuth redirects to same-origin paths. Validate file content and block SVG uploads. Escape email HTML and validate database filter inputs. Replace the vulnerable XLSX dependency while preserving imports. Tighten CSP while verifying required integrations. Add error boundaries, fix form labels and keyboard navigation, and add CI checks. Report verified content and backup admin setup as owner actions if they require approved content or account access.

VERIFICATION

Run npm ci, type checking, lint, relevant tests, npm audit, and the production build. Add focused regression coverage where needed for permission checks, blog rendering, multi-item fulfillment, refund state transitions, download grants, and partial settings updates.

In staging, verify single-plan and multi-plan checkout, repeated webhook delivery, successful/pending/failed refunds, authorized downloads, quote submission, real file uploads, and admin saves that persist across redeploys. Verify the video sitemap and record response time and payload size for the four slow routes. Continue independent work if a staging service or credential is unavailable and record the exact check that remains blocked.

FINAL HANDOFF

Return a table mapping each review finding to Fixed, Already fixed, or Blocked. Include changed files and migrations, verification evidence, remaining owner actions, and the production rollout and rollback order. Clearly distinguish checks you ran from checks still pending.