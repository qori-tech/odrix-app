import type { SupabaseClient } from '@supabase/supabase-js';
import type { SupabaseConfig } from './supabase-config.ts';

export function googleCallback(base: string): string {
  const url = new URL(base);
  if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)))) throw { code: 'google_callback_invalid' };
  return `${url.origin}/acceso-google`;
}

/** Fail on the login page when Google is disabled, rather than opening an API error. */
export async function requireGoogleProvider(config: SupabaseConfig, fetcher: typeof fetch = fetch) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetcher(`${config.url}/auth/v1/settings`, { headers: { apikey: config.publishableKey }, signal: controller.signal, cache: 'no-store' });
    if (!response.ok) throw { code: 'google_settings_unavailable' };
    const settings = await response.json();
    if (settings?.external?.google !== true) throw { code: 'google_provider_disabled' };
  } finally { clearTimeout(timeout); }
}

export async function prepareGoogleSignIn(auth: Pick<SupabaseClient['auth'], 'signInWithOAuth'>, base: string, config: SupabaseConfig, fetcher: typeof fetch = fetch): Promise<string> {
  const redirectTo = googleCallback(base);
  await requireGoogleProvider(config, fetcher);
  const { data, error } = await auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } } });
  if (error) throw error;
  if (!data.url || data.provider !== 'google') throw { code: 'google_callback_invalid' };
  const url = new URL(data.url);
  if (url.origin !== new URL(config.url).origin || url.username || url.password || url.pathname !== '/auth/v1/authorize' || url.searchParams.get('provider') !== 'google' || url.searchParams.get('redirect_to') !== redirectTo) throw { code: 'google_callback_invalid' };
  return url.href;
}

export function googleCallbackError(code: string | undefined): string {
  if (code === 'access_denied') return 'Cancelaste el acceso con Google. Puedes volver a intentarlo.';
  return 'No se pudo completar el acceso con Google. Vuelve al login e inténtalo de nuevo en este navegador.';
}
