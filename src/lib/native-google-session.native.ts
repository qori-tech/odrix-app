import { authStorage } from './auth-storage';
import { RECOVERY_STORAGE_KEY } from './auth-state-keys';
import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createNativeGoogleCompletion, NATIVE_GOOGLE_CALLBACK, prepareNativeGoogleSignIn } from './native-google-auth';
import { getSupabase } from './supabase';
import type { SupabaseConfig } from './supabase-config';

export function googleNativeBuildRequired() { return Constants.appOwnership === 'expo'; }
let completion: ReturnType<typeof createNativeGoogleCompletion> | undefined;
export function completeNativeGoogleSignIn(callback: string) {
  completion ??= createNativeGoogleCompletion({ exchangeCodeForSession: async (...args) => {
    await authStorage.removeItem(RECOVERY_STORAGE_KEY);
    return getSupabase().auth.exchangeCodeForSession(...args);
  } });
  return completion(callback);
}
export async function signInWithNativeGoogle(auth: SupabaseClient['auth'], config: SupabaseConfig): Promise<void> {
  if (googleNativeBuildRequired()) throw { code: 'google_native_build_required' };
  // The SDK must generate its verifier with native secure randomness, never Math.random.
  if (!globalThis.crypto) Object.defineProperty(globalThis, 'crypto', { value: {}, configurable: true });
  if (typeof globalThis.crypto.getRandomValues !== 'function') Object.defineProperty(globalThis.crypto, 'getRandomValues', { value: Crypto.getRandomValues, configurable: true });
  const url = await prepareNativeGoogleSignIn(auth, config, value => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value, { encoding: Crypto.CryptoEncoding.BASE64 }));
  const result = await WebBrowser.openAuthSessionAsync(url, NATIVE_GOOGLE_CALLBACK);
  if (result.type === 'cancel' || result.type === 'dismiss') throw { code: 'google_auth_cancelled' };
  if (result.type !== 'success') throw { code: 'google_callback_invalid' };
  await completeNativeGoogleSignIn(result.url);
}
