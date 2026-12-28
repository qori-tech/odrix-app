import assert from 'node:assert/strict';
import test from 'node:test';
import { Buffer } from 'node:buffer';
import { parseSupabaseConfig } from '../src/lib/supabase-config.ts';

const url = 'https://example.supabase.co';
const key = 'sb_publishable_test_value';
const jwt = role => `eyJhbGciOiJIUzI1NiJ9.${Buffer.from(JSON.stringify({ role })).toString('base64url')}.test`;

test('accepts and normalizes public API configuration', () => {
  assert.deepEqual(parseSupabaseConfig(` ${url}/ `, ` ${key} `), { url, publishableKey: key });
});
test('accepts legacy anon keys', () => {
  assert.equal(parseSupabaseConfig(url, jwt('anon')).publishableKey, jwt('anon'));
});
test('rejects missing values and dashboard URLs', () => {
  assert.throws(() => parseSupabaseConfig(url, undefined));
  assert.throws(() => parseSupabaseConfig('https://supabase.com/dashboard/project/example', key));
  assert.throws(() => parseSupabaseConfig('https://supabase.com', key));
});
test('rejects privileged credentials without exposing the value', () => {
  for (const secret of ['sb_secret_test_private_key', jwt('service_role')]) {
    assert.throws(() => parseSupabaseConfig(url, secret), error => !error.message.includes(secret));
  }
});
test('rejects unsafe or malformed API URLs', () => {
  for (const unsafe of ['not-a-url', 'http://example.supabase.co', `${url}/rest/v1`, `${url}/?key=value`, 'https://user:password@example.supabase.co']) assert.throws(() => parseSupabaseConfig(unsafe, key));
});
test('allows local development URLs', () => {
  assert.equal(parseSupabaseConfig('http://127.0.0.1:54321', key).url, 'http://127.0.0.1:54321');
});
