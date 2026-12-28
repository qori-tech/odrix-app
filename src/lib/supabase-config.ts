export type SupabaseConfig = { url: string; publishableKey: string };

/** Validate public client configuration without ever including its values in errors. */
export function parseSupabaseConfig(rawUrl: string | undefined, rawKey: string | undefined): SupabaseConfig {
  const url = rawUrl?.trim();
  const publishableKey = rawKey?.trim();
  if (!url || !publishableKey) throw new Error('Completa EXPO_PUBLIC_SUPABASE_URL y EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local.');

  let parsed: URL;
  try { parsed = new URL(url); }
  catch { throw new Error('La URL de Supabase no es válida. Usa la Project URL del panel Connect.'); }
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
  if ((parsed.protocol !== 'https:' && !(local && parsed.protocol === 'http:')) || parsed.pathname !== '/' || parsed.search || parsed.hash || parsed.username || parsed.password || parsed.hostname === 'supabase.com') {
    throw new Error('Usa la Project URL de la API de Supabase, no el enlace al dashboard.');
  }

  // Legacy anon JWTs are accepted, but privileged service_role JWTs are not.
  let anon = false;
  if (publishableKey.split('.').length === 3) {
    try {
      const payload = publishableKey.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      anon = JSON.parse(globalThis.atob(payload)).role === 'anon';
    } catch { /* An invalid JWT is rejected below. */ }
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(publishableKey) && !anon) {
    throw new Error('Usa una clave pública publishable o anon. Las claves secretas y service_role no se admiten en la app.');
  }
  return { url: parsed.origin, publishableKey };
}
