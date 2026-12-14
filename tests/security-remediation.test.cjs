const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const crypto = require("node:crypto");
const ts = require("typescript");

function loadTs(file, mocks = {}, env = {}) {
  const filename = path.resolve(file);
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText;
  const moduleObj = { exports: {} };
  vm.runInNewContext(
    source,
    {
      module: moduleObj,
      exports: moduleObj.exports,
      Buffer,
      URL,
      Date,
      process: { env, cwd: () => process.cwd() },
      console: { error() {}, warn() {}, log() {} },
      require(name) {
        if (name in mocks) return mocks[name];
        if (name === "@/lib/errors") return loadTs("src/lib/errors.ts");
        if (name === "next/server") {
          class MockNextResponse extends Response {
            static json(body, init) {
              return new Response(JSON.stringify(body), {
                ...init,
                headers: { "content-type": "application/json", ...(init?.headers || {}) },
              });
            }
            static redirect(url, init) {
              return new Response(null, {
                status: typeof init === "number" ? init : init?.status || 302,
                headers: { location: String(url) },
              });
            }
          }
          return { NextResponse: MockNextResponse };
        }
        return require(name);
      },
    },
    { filename }
  );
  return moduleObj.exports;
}

// 1. HTML Sanitization & JSON-LD Safety
test("sanitizeHtmlContent strips XSS vectors, demotes h1, and allows only safe YouTube iframes", () => {
  const { sanitizeHtmlContent, escapeHtml } = loadTs("src/utils/text.ts");
  const dirty = `
    <h1>Main</h1>
    <p onclick="alert(1)">Hello <script>alert("xss")</script></p>
    <a href="javascript:alert(1)">bad</a>
    <img src="https://example.com/a.jpg" onerror="alert(2)">
    <iframe src="https://evil.example/embed"></iframe>
    <iframe src="https://www.youtube-nocookie.com/embed/abc12345678"></iframe>
  `;
  const clean = sanitizeHtmlContent(dirty);
  assert.ok(!clean.includes("<script"), "script tag stripped");
  assert.ok(!clean.includes("onclick"), "event handler stripped");
  assert.ok(!clean.includes("onerror"), "onerror stripped");
  assert.ok(!clean.includes("javascript:"), "javascript: URL stripped");
  assert.ok(!clean.includes("evil.example"), "non-allowlisted iframe stripped");
  assert.ok(clean.includes("youtube-nocookie.com/embed/abc12345678"), "YouTube iframe preserved");
  assert.ok(clean.includes("<h2>Main</h2>"), "h1 demoted to h2");
  assert.equal(escapeHtml('<script>"test"</script>'), "&lt;script&gt;&quot;test&quot;&lt;/script&gt;");
});

test("safeJsonLd escapes closing script sequences", () => {
  const { safeJsonLd } = loadTs("src/lib/seo.ts");
  const out = safeJsonLd({ title: "</script><script>alert(1)</script>" });
  assert.ok(!out.includes("</script>"));
  assert.ok(out.includes("\\u003c/script\\u003e"));
});

// 2. Cron Bearer Header Fail-Closed Protection
test("cron endpoints fail closed when CRON_SECRET is missing and reject query secrets", async () => {
  const cronNoSecret = loadTs(
    "src/app/api/youtube/cron/route.ts",
    {
      "@/lib/youtubeService": { syncYouTubeChannel: async () => assert.fail("Must not run") },
      "@/lib/videoStore": { readAutoSyncConfigFromDb: async () => ({ enabled: true }), saveAutoSyncConfig: () => {} },
    },
    {}
  );
  const resMissing = await cronNoSecret.GET(new Request("https://example.test/api/youtube/cron"));
  assert.equal(resMissing.status, 503);

  const cronWithSecret = loadTs(
    "src/app/api/youtube/cron/route.ts",
    {
      "@/lib/youtubeService": { syncYouTubeChannel: async () => assert.fail("Must not run") },
      "@/lib/videoStore": { readAutoSyncConfigFromDb: async () => ({ enabled: false }), saveAutoSyncConfig: () => {} },
    },
    { CRON_SECRET: "super-secret-cron" }
  );
  const resQuery = await cronWithSecret.GET(
    new Request("https://example.test/api/youtube/cron?secret=super-secret-cron")
  );
  assert.equal(resQuery.status, 401);

  const resBearer = await cronWithSecret.GET(
    new Request("https://example.test/api/youtube/cron", {
      headers: { authorization: "Bearer super-secret-cron" },
    })
  );
  assert.equal(resBearer.status, 200);
});

// 3. WebSub HMAC Verification & Empty Payload Rejection
test("YouTube WebSub webhook rejects missing secret, bad HMAC, and empty payloads without triggering sync", async () => {
  const secret = "websub-test-secret";
  const channelId = "UCe8Cs76lnVixGuymeoyExKg";
  const route = loadTs(
    "src/app/api/webhooks/youtube/route.ts",
    {
      "@/lib/youtubeRss": { parseYouTubeAtomFeed: () => [] },
      "@/lib/seoBlogGenerator": { generateSeoBlogFromVideo: () => assert.fail("Must not run") },
      "@/lib/blogStore": { readBlogsFromStore: () => [], saveCustomBlog: () => {} },
      "@/lib/videoStore": { readVideosFromStore: () => [], upsertVideo: () => {} },
      "@/lib/youtubeService": { fetchYouTubeVideoByUrl: async () => null, KNOWN_DEMO_VIDEO_IDS: new Set() },
      "@/lib/supabase": { supabaseAdmin: {}, isSupabaseConfigured: () => false },
    },
    { YOUTUBE_WEBSUB_SECRET: secret, YOUTUBE_CHANNEL_ID: channelId }
  );

  const badSig = await route.POST(
    new Request("https://example.test/api/webhooks/youtube", {
      method: "POST",
      headers: { "x-hub-signature": "sha1=deadbeef" },
      body: "<feed></feed>",
    })
  );
  assert.equal(badSig.status, 401);

  const emptyHmac = crypto.createHmac("sha256", secret).update(Buffer.from("", "utf8")).digest("hex");
  const emptyRes = await route.POST(
    new Request("https://example.test/api/webhooks/youtube", {
      method: "POST",
      headers: { "x-hub-signature-256": `sha256=${emptyHmac}` },
      body: "",
    })
  );
  assert.equal(emptyRes.status, 400);
});

// 4. Multi-Plan Fulfillment Creates One Grant Per Paid Plan Item
test("multi-plan checkout verification issues one deterministic grant per purchased plan item", async () => {
  const plans = {
    "plan-a": { id: "fp-a", title: "Plan A", filePath: "plans/a.pdf", price: 299 },
    "plan-b": { id: "fp-b", title: "Plan B", filePath: "plans/b.pdf", price: 399 },
  };
  let order = {
    id: "ord-multi-1",
    order_number: "MH-ORD-MULTI",
    payment_id: "cs_test_multi123",
    total_amount: 698,
    customer_email: "buyer@example.test",
    payment_status: "PENDING",
    download_access: [],
  };
  const { verifyCheckoutSession } = loadTs(
    "src/lib/verifyCheckoutSession.ts",
    {
      "@/lib/stripe": {
        isStripeConfigured: () => true,
        stripe: {
          checkout: {
            sessions: {
              retrieve: async () => ({
                id: "cs_test_multi123",
                status: "complete",
                payment_status: "paid",
                payment_intent: "pi_test_multi123",
                metadata: {
                  orderNumber: "MH-ORD-MULTI",
                  primaryPlanSlug: "plan-a",
                  planSlugs: "plan-a,plan-b",
                },
                amount_total: 69800,
                currency: "usd",
                created: Math.floor(Date.now() / 1000),
              }),
            },
          },
        },
      },
      "@/lib/supabase": { isSupabaseConfigured: () => false },
      "@/lib/orderStore": {
        getOrderByIdOrNumber: () => order,
        saveCustomOrder: (v) => {
          order = v;
        },
      },
      "@/lib/publicData": {
        getPublicFloorPlanBySlug: async (slug) => plans[slug] || null,
      },
    },
    { STRIPE_SECRET_KEY: "sk_test_isolated" }
  );

  const res1 = await verifyCheckoutSession("cs_test_multi123");
  assert.equal(res1.status, 200);
  const body1 = await res1.json();
  assert.equal(body1.grants.length, 2);
  assert.notEqual(body1.grants[0].downloadToken, body1.grants[1].downloadToken);
  assert.equal(order.download_access.length, 2);

  // Idempotent retry produces identical tokens and does not duplicate grants
  const res2 = await verifyCheckoutSession("cs_test_multi123");
  const body2 = await res2.json();
  assert.equal(body2.grants.length, 2);
  assert.equal(body2.grants[0].downloadToken, body1.grants[0].downloadToken);
  assert.equal(body2.grants[1].downloadToken, body1.grants[1].downloadToken);
  assert.equal(order.download_access.length, 2);
});

// 5. Partial Settings Updates Preserve Omitted Fields & Handle Intentional Clears
test("partial settings updates preserve omitted fields and apply explicit clears", async () => {
  let savedSettings = {
    companyName: "ModularHome.com",
    phone: "+1 (812) 595-4033",
    email: "amishbuiltbuildings@gmail.com",
    announcementText: "Spring Sale Active",
    announcementEnabled: true,
  };

  const settingsRoute = loadTs("src/app/api/admin/settings/route.ts", {
    "next/cache": { revalidatePath: () => {} },
    "@/lib/auth": {
      requireAdminAuth: async () => ({ id: "admin-1", email: "a@b.c", name: "Admin", role: "SUPER_ADMIN" }),
      requireAdminRole: async () => ({ id: "admin-1", email: "a@b.c", name: "Admin", role: "SUPER_ADMIN" }),
    },
    "@/lib/supabase": { isSupabaseConfigured: () => false, supabaseAdmin: {} },
    "@/lib/db": { query: async () => ({ rows: [] }) },
    "@/lib/activityLog": { logActivity: async () => {} },
    "@/lib/settings": {
      getPublicGlobalSettings: async () => ({ ...savedSettings }),
      writeSettingsToStore: (next) => {
        savedSettings = next;
      },
    },
  });

  const req = new Request("https://example.test/api/admin/settings", {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ announcementText: "" }),
  });
  const res = await settingsRoute.PUT(req);
  assert.equal(res.status, 200);
  assert.equal(savedSettings.announcementText, "", "explicit empty string clears field");
  assert.equal(savedSettings.phone, "+1 (812) 595-4033", "omitted phone is preserved");
  assert.equal(savedSettings.email, "amishbuiltbuildings@gmail.com", "omitted email is preserved");
});
