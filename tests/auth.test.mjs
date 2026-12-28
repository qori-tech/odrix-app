import assert from 'node:assert/strict';
import test from 'node:test';
import { validateAuthForm, authErrorMessage } from '../src/lib/auth-model.ts';
import { createBrowserAuthStorage } from '../src/lib/browser-auth-storage.ts';
import { accountProfileForUser } from '../src/components/account-model.ts';

function storage() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) };
}
test('validates registration and does not trim the password', () => {
  assert.ok(validateAuthForm('signin', '', 'secret'));
  assert.ok(validateAuthForm('signin', 'invalid', 'secret'));
  assert.equal(validateAuthForm('signin', 'user@example.com', ' old password '), '');
  assert.ok(validateAuthForm('signup', 'user@example.com', 'short', 'short'));
  assert.ok(validateAuthForm('signup', 'user@example.com', 'long-password', 'different'));
  assert.equal(validateAuthForm('signup', 'user@example.com', 'long-password', 'long-password'), '');
});
test('shows safe Spanish auth errors without raw server messages', () => {
  assert.match(authErrorMessage({ code: 'invalid_credentials' }), /incorrectos/);
  assert.match(authErrorMessage({ code: 'email_not_confirmed' }), /Confirma/);
  assert.match(authErrorMessage({ status: 429 }), /Demasiados intentos/);
  assert.doesNotMatch(authErrorMessage({ message: 'private backend details' }), /private/);
});
test('remembered sessions survive controller recreation', () => {
  const local = storage(), tab = storage();
  const current = createBrowserAuthStorage(local, tab);
  current.setRemember(true); current.storage.setItem('token', 'remembered');
  assert.equal(local.getItem('token'), 'remembered');
  assert.equal(tab.getItem('token'), null);
  assert.equal(createBrowserAuthStorage(local, storage()).storage.getItem('token'), 'remembered');
});
test('unchecking remember moves tokens to the tab and removes durable copies', () => {
  const local = storage(), tab = storage();
  const current = createBrowserAuthStorage(local, tab);
  current.storage.setItem('token', 'old');
  current.setRemember(false); current.storage.setItem('token', 'tab-only');
  assert.equal(local.getItem('token'), null);
  assert.equal(tab.getItem('token'), 'tab-only');
  assert.equal(createBrowserAuthStorage(local, tab).storage.getItem('token'), 'tab-only');
  assert.equal(createBrowserAuthStorage(local, storage()).storage.getItem('token'), null);
  current.storage.removeItem('token');
  assert.equal(current.storage.getItem('token'), null);
});
test('storage restrictions fall back to an in-memory session that can be cleared', () => {
  const unavailable = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } };
  const current = createBrowserAuthStorage(unavailable, unavailable);
  current.storage.setItem('token', 'memory');
  assert.equal(current.storage.getItem('token'), 'memory');
  current.storage.removeItem('token');
  assert.equal(current.storage.getItem('token'), null);
});
test('uses the authenticated identity without granting metadata-based roles', () => {
  const profile = accountProfileForUser({ id: 'user-real-id', email: 'user@example.com', phone: '', user_metadata: { full_name: 'Usuario real', role: 'admin' } });
  assert.equal(profile.memberId, 'user-real-id');
  assert.equal(profile.name, 'Usuario real');
  assert.equal(profile.email, 'user@example.com');
  assert.equal(profile.role, undefined);
  assert.equal(accountProfileForUser({ id: 'other', email: 'other@example.com', user_metadata: {} }).name, 'other');
});
