import type { SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from './supabase-config.ts';
import { requireGoogleProvider } from './google-auth.ts';

export const NATIVE_GOOGLE_CALLBACK = 'negoapp://acceso-google';
type OAuth = Pick<SupabaseClient['auth'], 'signInWithOAuth'>;
type Exchange = Pick<SupabaseClient['auth'], 'exchangeCodeForSession'>;

/** The SDK keeps the verifier. Upgrade its native fallback before opening a browser. */
export async function prepareNativeGoogleSignIn(auth: OAuth, config: SupabaseConfig, sha256Base64: (value: string) => Promise<string>, fetcher: typeof fetch = fetch) {
  await requireGoogleProvider(config, fetcher);
  const { data, error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo: NATIVE_GOOGLE_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
  if (!data.url || data.provider !== 'google') throw { code: 'google_callback_invalid' };
  const url = new URL(data.url);
  if (url.origin !== new URL(config.url).origin || url.username || url.password || url.pathname !== '/auth/v1/authorize' || url.searchParams.get('provider') !== 'google' || url.searchParams.get('redirect_to') !== NATIVE_GOOGLE_CALLBACK) throw { code: 'google_callback_invalid' };
  const method = url.searchParams.get('code_challenge_method');
  const challenge = url.searchParams.get('code_challenge') ?? '';
  if (method === 'plain' && /^[A-Za-z0-9._~-]{43,128}$/.test(challenge)) {
    const digest = (await sha256Base64(challenge)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (!/^[A-Za-z0-9_-]{43}$/.test(digest)) throw { code: 'google_callback_invalid' };
    url.searchParams.set('code_challenge', digest);
    url.searchParams.set('code_challenge_method', 's256');
  } else if (method !== 's256' || !/^[A-Za-z0-9_-]{43}$/.test(challenge)) throw { code: 'google_callback_invalid' };
  return url.href;
}
export function nativeGoogleCallbackCode(value: string) {
  let url: URL;
  try { url = new URL(value); } catch { throw { code: 'google_callback_invalid' }; }
  if (url.protocol !== 'negoapp:' || url.hostname !== 'acceso-google' || url.pathname !== '' || url.username || url.password || url.port || url.hash) throw { code: 'google_callback_invalid' };
  if (url.searchParams.has('error') || url.searchParams.has('error_code')) throw { code: url.searchParams.get('error') === 'access_denied' ? 'google_auth_cancelled' : 'google_callback_invalid' };
  const code = url.searchParams.get('code');
  if (url.searchParams.getAll('code').length !== 1 || !code?.trim() || code.length > 4096 || url.searchParams.has('access_token') || url.searchParams.has('refresh_token')) throw { code: 'google_callback_invalid' };
  const flowId = url.searchParams.get('sb_flow_id');
  if (url.searchParams.getAll('sb_flow_id').length > 1 || (flowId && !/^[A-Za-z0-9_-]{8,64}$/.test(flowId))) throw { code: 'google_callback_invalid' };
  return { code, flowId };
}

/** Browser completion and the deep-link screen may receive the same result. */
export function createNativeGoogleCompletion(auth: Exchange) {
  let pending: { code: string; promise: Promise<void> } | undefined;
  let completedCode: string | undefined;
  return async (callback: string): Promise<void> => {
    const { code, flowId } = nativeGoogleCallbackCode(callback);
    if (code === completedCode) return;
    if (pending) {
      if (pending.code !== code) throw { code: 'google_auth_in_progress' };
      return pending.promise;
    }
    const promise = (async () => {
      const { data, error } = await auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
      if (error) throw error;
      if (!data.session || !data.user || data.user.id !== data.session.user.id) throw { code: 'google_native_session_missing' };
      completedCode = code;
    })();
    pending = { code, promise };
    try { await promise; } finally { if (pending?.promise === promise) pending = undefined; }
  };
}
