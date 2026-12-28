type Dispatch = { id: string; email: string; name: string; delivery: string; should_send: boolean; dispatched_at: string };
type Failure = { code?: string } | null;
export type InviteDependencies = {
  verify: (token: string) => Promise<boolean>;
  prepare: (payload: Record<string, unknown>) => Promise<{ data: Dispatch | null; error: Failure }>;
  send: (email: string, redirectTo: string, name: string, invitationId: string) => Promise<{ error: Failure }>;
  finish: (id: string, dispatchedAt: string, delivery: string) => Promise<{ error: Failure }>;
};
export async function handleTeamInvite(req: Request, origin: string, deps: InviteDependencies): Promise<Response> {
  const cors = { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' };
  const reply = (status: number, body: unknown) => Response.json(body, { status, headers: cors });
  try { if (!origin || new URL(origin).origin !== origin || !(origin.startsWith('https://') || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))) return reply(503, { code: 'configuration_required' }); } catch { return reply(503, { code: 'configuration_required' }); }
  if (req.headers.get('Origin') && req.headers.get('Origin') !== origin) return reply(403, { code: 'origin_denied' });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return reply(405, { code: 'method_not_allowed' });
  const authorization = req.headers.get('Authorization') ?? '';
  if (!authorization.startsWith('Bearer ')) return reply(401, { code: 'sign_in_required' });
  try {
    if (!await deps.verify(authorization.slice(7))) return reply(401, { code: 'sign_in_required' });
    let payload: Record<string, unknown>;
    try { const raw = await req.text();if (raw.length > 8000) return reply(413, { code: 'invalid_invitation' });payload = JSON.parse(raw);if (!payload || typeof payload !== 'object' || Array.isArray(payload)) throw new Error(); } catch { return reply(400, { code: 'invalid_invitation' }); }
    const { data: invitation, error } = await deps.prepare(payload);
    if (error || !invitation) return reply(error?.code === '42501' ? 403 : 400, { code: error?.code ?? 'invalid_invitation' });
    if (!invitation.should_send) return reply(200, { id: invitation.id, delivery: invitation.delivery });
    let delivery = 'failed';
    try {
      const redirect = new URL('/aceptar-invitacion', origin);redirect.searchParams.set('invitacion', invitation.id);
      const sent = await deps.send(invitation.email, redirect.toString(), invitation.name, invitation.id);
      delivery = !sent.error ? 'sent' : ['email_exists', 'user_already_exists'].includes(sent.error.code ?? '') ? 'existing_account' : 'failed';
    } catch { /* Retryable; never log invitation links, addresses or credentials. */ }
    const finished = await deps.finish(invitation.id, invitation.dispatched_at, delivery);
    if (finished.error) return reply(503, { code: 'delivery_unconfirmed' });
    return reply(200, { id: invitation.id, delivery });
  } catch { return reply(503, { code: 'invitation_unavailable' }); }
}
