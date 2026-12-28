import type { SupabaseClient } from '@supabase/supabase-js';

/** The caller supplies window.location.origin; never read a redirect from form data. */
export async function resendSignupConfirmation(auth: Pick<SupabaseClient['auth'], 'resend'>, email: string, origin: string) {
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) throw { code: 'email_address_invalid' };
  const url = new URL(origin);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw { code: 'account_link_invalid' };
  const { error } = await auth.resend({ type: 'signup', email: normalized, options: { emailRedirectTo: url.origin + '/' } });
  if (error) throw error;
}
