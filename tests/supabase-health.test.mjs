import assert from 'node:assert/strict';
import test from 'node:test';
import { checkSupabaseConnection } from '../src/lib/supabase-health.ts';

const config = { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test_value' };
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

test('checks an empty project without writing or reading records', async () => {
  const requests = [];
  const checks = await checkSupabaseConnection(config, async (url, options) => {
    requests.push({ url, options });
    return url.includes('/rest/v1/') ? json({ code: 'PGRST205' }, 404) : json({ disable_signup: false });
  });
  assert.ok(checks.every(check => check.ok));
  assert.equal(requests.length, 2);
  assert.ok(requests.every(({ options }) => options.method === 'GET' && options.headers.apikey === config.publishableKey));
  assert.match(requests[0].url, /limit=0$/);
});
test('accepts only zero-row data results and Auth settings objects', async () => {
  const checks = await checkSupabaseConnection(config, async url => url.includes('/rest/v1/') ? json([]) : json({ disable_signup: true }));
  assert.ok(checks.every(check => check.ok));
});
test('rejects unauthorized responses and unrelated 404 errors', async () => {
  const checks = await checkSupabaseConnection(config, async url => url.includes('/rest/v1/') ? json({ code: 'NOT_FOUND' }, 404) : json({ error: 'Invalid API key' }, 401));
  assert.ok(checks.every(check => !check.ok));
});
test('rejects unexpected successful payloads and network failures', async () => {
  const checks = await checkSupabaseConnection(config, async url => {
    if (url.includes('/rest/v1/')) return json([{ unexpected: 'record' }]);
    throw new Error('Network failure');
  });
  assert.ok(checks.every(check => !check.ok));
});
