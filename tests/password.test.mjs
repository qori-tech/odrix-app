import assert from 'node:assert/strict';
import test from 'node:test';
import { validateNewPassword, recoveryRedirect, RECOVERY_SENT } from '../src/lib/password-model.ts';
import { requestPasswordReset, savePassword, requestPasswordCode } from '../src/lib/password-service.ts';
import { authErrorMessage } from '../src/lib/auth-model.ts';

test('recovery sends a normalized email to a fixed callback and does not enumerate accounts', async () => {
  let call;
  await requestPasswordReset({ resetPasswordForEmail: async (...args) => { call = args; return { error: null }; } }, '  Owner@Example.com ', 'https://nego.example/untrusted?next=evil');
  assert.deepEqual(call, ['owner@example.com', { redirectTo: 'https://nego.example/restablecer-clave' }]);
  assert.match(RECOVERY_SENT, /^Si el correo/);
});
test('invalid addresses and unsafe redirects never send mail', async () => {
  let calls = 0;
  const auth = { resetPasswordForEmail: async () => { calls++; return { error: null }; } };
  await assert.rejects(requestPasswordReset(auth, 'bad', 'https://nego.example'));
  for (const base of ['javascript:alert(1)', 'http://nego.example', 'https://user:pass@nego.example']) await assert.rejects(requestPasswordReset(auth, 'a@example.com', base));
  assert.equal(calls, 0);
  assert.equal(recoveryRedirect('http://localhost:8081'), 'http://localhost:8081/restablecer-clave');
});
test('new passwords preserve spaces and reject mismatch, short values and reuse', () => {
  assert.ok(validateNewPassword('short', 'short'));
  assert.ok(validateNewPassword('valid-long-password', 'different'));
  assert.ok(validateNewPassword('same-password', 'same-password', 'same-password'));
  assert.ok(validateNewPassword('new-password', 'new-password', ''));
  assert.ok(validateNewPassword('a'.repeat(129), 'a'.repeat(129)));
  assert.equal(validateNewPassword(' padded password ', ' padded password '), '');
});
test('authenticated changes send current password and optional nonce only to Auth', async () => {
  let attributes;
  const auth = { updateUser: async value => { attributes = value; return { error: null }; } };
  await savePassword(auth, ' new-password ', ' new-password ', { current: ' old-password ', nonce: ' 123456 ' });
  assert.deepEqual(attributes, { password: ' new-password ', current_password: ' old-password ', nonce: '123456' });
  await savePassword(auth, 'reset-password', 'reset-password');
  assert.deepEqual(attributes, { password: 'reset-password' });
});
test('validation blocks writes and Auth failures propagate without false success', async () => {
  let calls = 0;
  const failure = { code: 'weak_password' };
  const auth = { updateUser: async () => { calls++; return { error: failure }; } };
  await assert.rejects(savePassword(auth, 'short', 'short'));
  assert.equal(calls, 0);
  await assert.rejects(savePassword(auth, 'valid-password', 'valid-password'), value => value === failure);
  assert.equal(calls, 1);
  await assert.rejects(requestPasswordReset({ resetPasswordForEmail: async () => ({ error: failure }) }, 'a@example.com', 'https://nego.example'), value => value === failure);
});
test('reauthentication codes and expired links have safe Spanish errors', async () => {
  await requestPasswordCode({ reauthenticate: async () => ({ error: null }) });
  await assert.rejects(requestPasswordCode({ reauthenticate: async () => ({ error: { code: 'reauthentication_needed' } }) }));
  assert.match(authErrorMessage({ code: 'reauthentication_needed' }), /código/);
  assert.match(authErrorMessage({ code: 'otp_expired' }), /enlace/);
  assert.match(authErrorMessage({ code: 'same_password' }), /diferente/);
  assert.doesNotMatch(authErrorMessage({ message: 'secret internal stack' }), /secret|stack/);
});
