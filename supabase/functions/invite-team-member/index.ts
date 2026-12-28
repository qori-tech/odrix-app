// eslint-disable-next-line import/no-unresolved -- npm: imports are resolved by the Deno Edge runtime.
import { createClient } from 'npm:@supabase/supabase-js@2.119.0';
import { handleTeamInvite } from '../_shared/invite-handler.ts';

// Gateway verification is disabled only because signing keys may use ES256.
// Every request is independently verified with Auth before owner RPCs or admin calls.
Deno.serve(req => {
  const url = Deno.env.get('SUPABASE_URL')!;
  const caller = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  return handleTeamInvite(req, Deno.env.get('APP_WEB_URL') ?? '', {
    verify: async token => { const { data, error } = await caller.auth.getUser(token);return !error && !!data.user && !data.user.is_anonymous; },
    prepare: async payload => await caller.rpc('prepare_team_invitation', payload),
    send: async (email, redirectTo, name, invitationId) => await admin.auth.admin.inviteUserByEmail(email, { redirectTo, data: { full_name: name, clinic_invitation_id: invitationId } }),
    finish: async (id, dispatchedAt, delivery) => await admin.rpc('finish_team_invitation_delivery', { p_id: id, p_dispatched_at: dispatchedAt, p_delivery: delivery }),
  });
});
