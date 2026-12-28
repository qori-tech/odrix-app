import type { SupabaseClient } from '@supabase/supabase-js';
import { recoveryRedirect, validateNewPassword, validateRecoveryEmail } from './password-model.ts';

type Auth = Pick<SupabaseClient['auth'], 'resetPasswordForEmail' | 'updateUser' | 'reauthenticate'>;

export async function requestPasswordReset(auth: Auth, email: string, base: string) {
  const invalid = validateRecoveryEmail(email);
  if (invalid) throw new Error(invalid);
  const { error } = await auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: recoveryRedirect(base) });
  if (error) throw error;
}

export async function savePassword(auth: Auth, password: string, confirmation: string, options: { current?: string; nonce?: string } = {}) {
  const invalid = validateNewPassword(password, confirmation, options.current);
  if (invalid) throw new Error(invalid);
  const { error } = await auth.updateUser({ password, ...(options.current === undefined ? {} : { current_password: options.current }), ...(options.nonce?.trim() ? { nonce: options.nonce.trim() } : {}) });
  if (error) throw error;
}

export async function requestPasswordCode(auth: Auth) {
  const { error } = await auth.reauthenticate();
  if (error) throw error;
}
