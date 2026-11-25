const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

// Route tests run with isolated dependencies: no live database, Stripe calls,
// emails, or customer files can be touched by this suite.
function load(file, mocks = {}, env = {}) {
  const filename = path.resolve(file);
  const source = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText;
  const module = { exports: {} };
  vm.runInNewContext(source, {
    module, exports: module.exports, Buffer, URL, Date,
    process: { env, cwd: () => process.cwd() },
    console: { error() {}, warn() {}, log() {} },
    require(name) {
      if (name in mocks) return mocks[name];
      if (name === '@/lib/errors') return load('src/lib/errors.ts');
      if (name === 'next/server') return { NextResponse: Response };
      if (['crypto', 'path', 'fs'].includes(name)) return require(name);
      throw new Error(`Unmocked dependency: ${name}`);
    },
  }, { filename });
  return module.exports;
}

const { canUseDownloadGrant } = load('src/lib/downloadAccess.ts');
test('download grants require paid orders, valid expiry and remaining downloads', () => {
  const now = Date.now();
  const valid = { expires_at: new Date(now + 10000).toISOString(), download_count: 0, max_downloads: 5 };
  assert.equal(canUseDownloadGrant(valid, 'PAID', 'COMPLETED', now), true);
  for (const status of ['PENDING', 'REFUNDED', 'FAILED', undefined]) assert.equal(canUseDownloadGrant(valid, status, 'COMPLETED', now), false);
  assert.equal(canUseDownloadGrant(valid, 'PAID', 'CANCELLED', now), false);
  for (const patch of [{ expires_at: new Date(now).toISOString() }, { expires_at: 'invalid' }, { download_count: 5 }, { download_count: -1 }, { max_downloads: null }]) {
    assert.equal(canUseDownloadGrant({ ...valid, ...patch }, 'PAID', 'COMPLETED', now), false);
  }
});

function verification({ configured = true, retrieve, order, save = () => assert.fail('Unexpected order mutation'), plan = { id: 'plan', title: 'Plan', filePath: 'plans/paid.pdf' } } = {}) {
  return load('src/lib/verifyCheckoutSession.ts', {
    '@/lib/stripe': { isStripeConfigured: () => configured, stripe: { checkout: { sessions: { retrieve: retrieve || (() => assert.fail('Unexpected Stripe call')) } } } },
    '@/lib/supabase': { isSupabaseConfigured: () => false },
    '@/lib/orderStore': { getOrderByIdOrNumber: () => order, saveCustomOrder: save },
    '@/lib/publicData': { getPublicFloorPlanBySlug: async () => plan },
  }, { STRIPE_SECRET_KEY: 'sk_test_isolated' }).verifyCheckoutSession;
}

test('missing, mock and simulated sessions cannot grant access', async () => {
  const verify = verification();
  for (const id of [null, '', 'cs_test_mock_123', 'cs_test_sim_123', 'invalid']) assert.equal((await verify(id)).status, 400);
});
test('unconfigured or failing Stripe verification fails closed', async () => {
  assert.equal((await verification({ configured: false })('cs_test_123')).status, 503);
  assert.equal((await verification({ retrieve: async () => { throw new Error('Stripe unavailable'); } })('cs_test_123')).status, 502);
});
test('unpaid and incomplete sessions cannot grant access', async () => {
  for (const session of [{ status: 'complete', payment_status: 'unpaid' }, { status: 'open', payment_status: 'paid' }]) {
    assert.equal((await verification({ retrieve: async () => session })('cs_test_123')).status, 400);
  }
});
const paidSession = { id: 'cs_test_123', status: 'complete', payment_status: 'paid', metadata: { orderNumber: 'ORDER-1', primaryPlanSlug: 'plan' }, amount_total: 49500, currency: 'usd', created: Math.floor(Date.now() / 1000) };
test('verification rejects unmatched, refunded and cancelled orders', async () => {
  for (const order of [null, { payment_id: 'cs_test_other', total_amount: 495 }, { payment_id: 'cs_test_123', total_amount: 1 }, { payment_id: 'cs_test_123', total_amount: 495, payment_status: 'REFUNDED' }, { payment_id: 'cs_test_123', total_amount: 495, order_status: 'CANCELLED' }]) {
    const response = await verification({ retrieve: async () => paidSession, order })('cs_test_123');
    assert.ok([403, 409].includes(response.status));
  }
});
test('verified payment grants access once and refreshes preserve limits and expiry', async () => {
  let order = { id: 'o1', order_number: 'ORDER-1', payment_id: 'cs_test_123', total_amount: 495, customer_email: 'buyer@example.test', payment_status: 'PENDING', download_access: [] };
  const first = await verification({ retrieve: async () => paidSession, order, save: (value) => { order = value; } })('cs_test_123');
  assert.equal(first.status, 200);
  const grant = await first.json();
  order.download_access[0].download_count = 5;
  const second = await verification({ retrieve: async () => paidSession, order, save: (value) => { order = value; } })('cs_test_123');
  const repeated = await second.json();
  assert.equal(repeated.downloadToken, grant.downloadToken);
  assert.equal(repeated.expiresAt, grant.expiresAt);
  assert.equal(order.download_access[0].download_count, 5);
  assert.equal(order.download_access.length, 1);
});

function webhook(mocks = {}, env = { STRIPE_WEBHOOK_SECRET: 'whsec_isolated' }) {
  return load('src/app/api/payments/stripe/webhook/route.ts', {
    '@/lib/stripe': { constructStripeWebhookEvent: () => { throw new Error('Invalid signature'); } },
    '@/lib/supabase': {}, '@/lib/customerStore': {}, '@/lib/orderStore': {}, '@/lib/emailService': {}, '@/lib/verifyCheckoutSession': {}, ...mocks,
  }, env).POST;
}
test('webhooks reject absent signatures, invalid signatures and missing configuration', async () => {
  const request = (signature) => new Request('https://example.test/webhook', { method: 'POST', headers: signature ? { 'stripe-signature': signature } : {}, body: '{}' });
  assert.equal((await webhook()(request())).status, 400);
  assert.equal((await webhook()(request('invalid'))).status, 400);
  assert.equal((await webhook({}, {})(request('signature'))).status, 503);
});
test('signed but unpaid webhook does not fulfill an order', async () => {
  const handler = webhook({ '@/lib/stripe': { constructStripeWebhookEvent: () => ({ id: 'evt_test', type: 'checkout.session.completed', data: { object: { payment_status: 'unpaid' } } }) }, '@/lib/customerStore': { isWebhookProcessed: async () => false } });
  const response = await handler(new Request('https://example.test/webhook', { method: 'POST', headers: { 'stripe-signature': 'valid' }, body: '{}' }));
  assert.equal(response.status, 200);
  assert.equal((await response.json()).fulfilled, false);
});

test('download route rejects catalog slugs, short IDs, expired and exhausted tokens', async () => {
  let orders = [];
  const { GET } = load('src/app/api/downloads/[token]/route.ts', {
    '@/lib/supabase': { isSupabaseConfigured: () => false },
    '@/lib/downloadAccess': { canUseDownloadGrant },
    '@/lib/orderStore': { readOrdersFromStore: () => orders, saveCustomOrder: () => assert.fail('Unexpected write') },
  });
  const request = (token) => GET(new Request('https://example.test/download'), { params: Promise.resolve({ token }) });
  assert.equal((await request('alpine-sanctuary-900')).status, 401);
  for (const grant of [{ expires_at: new Date(0).toISOString(), download_count: 0 }, { expires_at: new Date(Date.now() + 10000).toISOString(), download_count: 5 }]) {
    orders = [{ payment_status: 'PAID', download_access: [{ ...grant, id: 'short', download_token: 'secure-token', max_downloads: 5 }] }];
    assert.equal((await request('short')).status, 401);
    assert.equal((await request('secure-token')).status, 403);
  }
});
