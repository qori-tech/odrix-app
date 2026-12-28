/** Administrative invite emails use implicit callbacks without a PKCE verifier.
 * Only this dedicated route can opt into that callback format; other auth stays PKCE.
 * Supabase AuthProvider still validates the resulting identity with getUser(). */
export function isImplicitInvitationCallback(href: string): boolean {
  try {
    const url = new URL(href);
    const hash = new URLSearchParams(url.hash.slice(1));
    return url.pathname === '/aceptar-invitacion' && hash.get('type') === 'invite' && !!hash.get('access_token') && !!hash.get('refresh_token');
  } catch { return false; }
}
