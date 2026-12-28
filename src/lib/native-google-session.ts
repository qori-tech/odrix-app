import type { SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from './supabase-config';

export function googleNativeBuildRequired() { return false; }
export async function signInWithNativeGoogle(_auth: SupabaseClient['auth'], _config: SupabaseConfig): Promise<void> {
  throw { code: 'google_callback_invalid' };
}
export async function completeNativeGoogleSignIn(_callback: string): Promise<void> {
  throw { code: 'google_callback_invalid' };
}
