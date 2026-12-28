import { NATIVE_AUTH_BASE, nativeAccountRedirect } from './native-account-link-model.ts';
import type { SupabaseClient, User } from '@supabase/supabase-js';

type Auth = Pick<SupabaseClient['auth'], 'getUser' | 'updateUser' | 'resend'>;
export const normalizeEmail = (value: string) => value.trim().toLowerCase();
export function validateEmailChange(value: string, current: string): string {
  const email = normalizeEmail(value);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Introduce un correo electrónico válido.';
  if (email === normalizeEmail(current)) return 'Introduce un correo diferente al actual.';
  return '';
}
export function emailChangeRedirect(base: string): string {
  if (base === NATIVE_AUTH_BASE) return nativeAccountRedirect('email_change');
  const url = new URL(base);
  if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) throw new Error('Invalid email callback origin');
  return `${url.origin}/confirmar-correo`;
}
export function pendingEmail(user: Pick<User, 'email' | 'new_email'>): string {
  return user.new_email && normalizeEmail(user.new_email) !== normalizeEmail(user.email ?? '') ? user.new_email : '';
}
export function emailRetrySeconds(sentAt: string | undefined, now = Date.now()): number {
  const sent = Date.parse(sentAt ?? '');
  return Number.isFinite(sent) ? Math.min(60, Math.max(0, Math.ceil((sent + 60000 - now) / 1000))) : 0;
}
async function ownUser(auth: Auth, expectedId: string) {
  const { data, error } = await auth.getUser();
  if (error) throw error;
  if (!data.user || data.user.id !== expectedId) throw { code: 'session_not_found' };
  return data.user;
}
export async function requestEmailChange(auth: Auth, expectedId: string, email: string, base: string) {
  const redirect = emailChangeRedirect(base);
  const user = await ownUser(auth, expectedId);
  const invalid = validateEmailChange(email, user.email ?? '');
  if (invalid) throw new Error(invalid);
  const { data, error } = await auth.updateUser({ email: normalizeEmail(email) }, { emailRedirectTo: redirect });
  if (error) throw error;
  if (!data.user || data.user.id !== expectedId) throw { code: 'session_not_found' };
  return data.user;
}
export async function resendEmailChange(auth: Auth, expectedId: string, base: string) {
  const redirect = emailChangeRedirect(base);
  const user = await ownUser(auth, expectedId);
  const email = pendingEmail(user);
  if (!email) throw { code: 'email_change_missing' };
  const { error } = await auth.resend({ type: 'email_change', email, options: { emailRedirectTo: redirect } });
  if (error) throw error;
}
