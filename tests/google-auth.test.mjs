import assert from 'node:assert/strict';
import test from 'node:test';
import { createClient } from '@supabase/supabase-js';
import { googleCallback, googleCallbackError, prepareGoogleSignIn } from '../src/lib/google-auth.ts';
import { authErrorMessage } from '../src/lib/auth-model.ts';
import { createBrowserAuthStorage } from '../src/lib/browser-auth-storage.ts';

const config = { url: 'https://qa-project.supabase.co', publishableKey: 'sb_publishable_test_only' };
const enabled = async () => new Response(JSON.stringify({ external: { google: true } }), { status: 200 });
const validUrl = `${config.url}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent('http://localhost:8081/acceso-google')}`;
const oauth = async () => ({ data: { provider: 'google', url: validUrl }, error: null });

test('uses a fixed callback and rejects unsafe origins', () => {
  assert.equal(googleCallback('http://localhost:8081/?next=https://evil.example'), 'http://localhost:8081/acceso-google');
  for (const url of ['javascript:alert(1)', 'http://production.example', 'https://u:p@example.com']) assert.throws(() => googleCallback(url));
});
test('disabled providers stay on the login page without starting OAuth', async () => {
  let started = 0;
  await assert.rejects(prepareGoogleSignIn({ signInWithOAuth: async () => { started++; } }, 'http://localhost:8081', config, async () => new Response(JSON.stringify({ external: { google: false } }))), { code: 'google_provider_disabled' });
  assert.equal(started, 0);
  assert.match(authErrorMessage({ code: 'google_provider_disabled' }), /no está habilitado/);
});
test('settings use only the public key and fail without false success on network errors', async () => {
  let request;
  await assert.rejects(prepareGoogleSignIn({ signInWithOAuth: oauth }, 'http://localhost:8081', config, async (...args) => { request = args; return new Response('', { status: 503 }); }), { code: 'google_settings_unavailable' });
  assert.equal(request[0], `${config.url}/auth/v1/settings`);
  assert.deepEqual(request[1].headers, { apikey: config.publishableKey });
  assert.equal(request[1].cache, 'no-store');
  await assert.rejects(prepareGoogleSignIn({ signInWithOAuth: oauth }, 'http://localhost:8081', config, async () => { throw new TypeError('private transport details'); }));
});
test('requests Google with account selection and no offline access or extra scopes', async () => {
  let credentials;
  const result = await prepareGoogleSignIn({ signInWithOAuth: async value => { credentials = value; return oauth(); } }, 'http://localhost:8081', config, enabled);
  assert.deepEqual(credentials, { provider: 'google', options: { redirectTo: 'http://localhost:8081/acceso-google', skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
  assert.equal(result, validUrl);
});
test('rejects an unexpected destination, provider or callback', async () => {
  for (const url of [validUrl.replace(config.url, 'https://evil.example'), validUrl.replace('/authorize', '/user'), validUrl.replace('provider=google', 'provider=github'), validUrl.replace('acceso-google', 'unexpected')]) {
    await assert.rejects(prepareGoogleSignIn({ signInWithOAuth: async () => ({ data: { provider: 'google', url }, error: null }) }, 'http://localhost:8081', config, enabled), { code: 'google_callback_invalid' });
  }
});
test('SDK errors and missing URLs cannot produce a successful navigation', async () => {
  const failure = { code: 'provider_disabled', message: 'secret internal message' };
  await assert.rejects(prepareGoogleSignIn({ signInWithOAuth: async () => ({ data: {}, error: failure }) }, 'http://localhost:8081', config, enabled), value => value === failure);
  await assert.rejects(prepareGoogleSignIn({ signInWithOAuth: async () => ({ data: { provider: 'google', url: null }, error: null }) }, 'http://localhost:8081', config, enabled), { code: 'google_callback_invalid' });
  assert.doesNotMatch(authErrorMessage(failure), /secret|internal/);
});
test('real SDK generates a PKCE challenge and retains a tab-only verifier', async () => {
  const makeStorage = () => { const values = new Map(); return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key), keys: () => [...values.keys()] }; };
  const local = makeStorage(), tab = makeStorage(), controller = createBrowserAuthStorage(local, tab);
  controller.setRemember(false);
  const client = createClient(config.url, config.publishableKey, { auth: { storage: controller.storage, storageKey: 'qa-google', flowType: 'pkce', autoRefreshToken: false, detectSessionInUrl: false } });
  const url = new URL(await prepareGoogleSignIn(client.auth, 'http://localhost:8081', config, enabled));
  assert.equal(url.searchParams.get('code_challenge_method'), 's256');
  assert.ok(url.searchParams.get('code_challenge').length >= 43);
  assert.ok(tab.keys().some(key => key.includes('code-verifier')));
  assert.ok(!local.keys().some(key => key.includes('code-verifier')));
  assert.equal(url.searchParams.get('access_type'), null);
});
test('callback cancellation and unknown errors never display provider messages', () => {
  assert.match(googleCallbackError('access_denied'), /Cancelaste/);
  assert.doesNotMatch(googleCallbackError('secret internal details'), /secret|internal/);
});
