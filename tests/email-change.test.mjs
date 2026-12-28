import assert from 'node:assert/strict';
import test from 'node:test';
import { validateEmailChange, pendingEmail, emailRetrySeconds, emailChangeRedirect, requestEmailChange, resendEmailChange } from '../src/lib/email-change.ts';
import { authErrorMessage } from '../src/lib/auth-model.ts';
const current = { id: 'account-a', email: 'old@example.com', new_email: '' };
const pending = { ...current, new_email: 'new@example.com' };

test('rejects current, malformed and oversized email addresses', () => {
  for (const email of [' OLD@EXAMPLE.COM ', 'broken', 'x\r\n@example.com', `${'x'.repeat(250)}@example.com`]) assert.ok(validateEmailChange(email, current.email));
  assert.equal(validateEmailChange(' NEW@EXAMPLE.COM ', current.email), '');
});
test('keeps the current email separate from the pending address', () => {
  assert.equal(pendingEmail(pending), 'new@example.com');
  assert.equal(pending.email, 'old@example.com');
  assert.equal(pendingEmail({ email: 'a@example.com', new_email: ' A@example.com ' }), '');
  assert.equal(pendingEmail(current), '');
});
test('callbacks use a fixed trusted-origin path', () => {
  assert.equal(emailChangeRedirect('http://localhost:8081/?next=https://evil.example'), 'http://localhost:8081/confirmar-correo');
  for (const url of ['javascript:alert(1)', 'http://production.example', 'https://u:p@example.com']) assert.throws(() => emailChangeRedirect(url));
});
test('change revalidates the account and sends only a normalized email to Auth', async () => {
  const calls = [];
  const result = await requestEmailChange({ getUser: async () => ({ data: { user: current }, error: null }), updateUser: async (...args) => { calls.push(args); return { data: { user: pending }, error: null }; } }, current.id, ' NEW@EXAMPLE.COM ', 'https://nego.example');
  assert.deepEqual(calls, [[{ email: 'new@example.com' }, { emailRedirectTo: 'https://nego.example/confirmar-correo' }]]);
  assert.equal(result.email, current.email);
  assert.equal(result.new_email, pending.new_email);
});
test('expired or changed accounts cannot request changes or resend links', async () => {
  let writes = 0;
  const auth = { getUser: async () => ({ data: { user: { ...current, id: 'account-b' } }, error: null }), updateUser: async () => { writes++; }, resend: async () => { writes++; } };
  await assert.rejects(requestEmailChange(auth, current.id, 'new@example.com', 'https://nego.example'), { code: 'session_not_found' });
  await assert.rejects(resendEmailChange(auth, current.id, 'https://nego.example'), { code: 'session_not_found' });
  auth.getUser = async () => ({ data: { user: null }, error: { code: 'session_expired' } });
  await assert.rejects(requestEmailChange(auth, current.id, 'new@example.com', 'https://nego.example'), { code: 'session_expired' });
  assert.equal(writes, 0);
});
test('resend uses the server pending address and fails once the change is complete', async () => {
  let sent;
  const auth = { getUser: async () => ({ data: { user: pending }, error: null }), resend: async value => { sent = value; return { error: null }; } };
  await resendEmailChange(auth, current.id, 'https://nego.example');
  assert.deepEqual(sent, { type: 'email_change', email: pending.new_email, options: { emailRedirectTo: 'https://nego.example/confirmar-correo' } });
  auth.getUser = async () => ({ data: { user: current }, error: null });
  await assert.rejects(resendEmailChange(auth, current.id, 'https://nego.example'), { code: 'email_change_missing' });
});
test('server failures do not report success or expose internal errors', async () => {
  const failure = { code: 'email_exists', message: 'internal database details' };
  await assert.rejects(requestEmailChange({ getUser: async () => ({ data: { user: current }, error: null }), updateUser: async () => ({ data: { user: null }, error: failure }) }, current.id, 'new@example.com', 'https://nego.example'), value => value === failure);
  assert.doesNotMatch(authErrorMessage(failure), /internal|database/);
  assert.match(authErrorMessage({ code: 'email_change_missing' }), /pendiente/);
});
test('resend wait survives reload and tolerates invalid dates or clock differences', () => {
  const now = Date.parse('2026-12-03T12:00:00Z');
  assert.equal(emailRetrySeconds('2026-12-03T11:59:40Z', now), 40);
  assert.equal(emailRetrySeconds('2026-12-03T11:58:00Z', now), 0);
  assert.equal(emailRetrySeconds('2026-12-03T12:01:00Z', now), 60);
  assert.equal(emailRetrySeconds(undefined, now), 0);
});
