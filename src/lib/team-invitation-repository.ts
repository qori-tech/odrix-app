import { getSupabase } from './supabase';
import { teamAddPayload } from './team-directory-model';
import type { MemberDraft } from '@/components/team-model';
import type { TeamInvitation } from './team-invitation-model';
export async function inviteTeamMember(clinicId: string, requestId: string, roleId: string, draft: MemberDraft) {
  const { data, error } = await getSupabase().functions.invoke('invite-team-member', { body: teamAddPayload(clinicId, requestId, roleId, draft) });
  if (error) {
    let code: string | undefined;
    try { code = (await error.context?.json())?.code; } catch { /* No raw server diagnostics in UI. */ }
    throw { code: code ?? (error.context?.status === 404 ? 'function_not_deployed' : error.context?.status === 401 ? 'sign_in_required' : error.name === 'FunctionsFetchError' ? 'function_unreachable' : undefined) };
  }
  if (!data?.id || !['sent', 'sending', 'failed', 'existing_account'].includes(data.delivery)) throw new Error('Invalid invitation response');
  return data as Pick<TeamInvitation, 'id' | 'delivery'>;
}
export async function listTeamInvitations(clinicId: string) {
  const { data, error } = await getSupabase().from('clinic_team_invitations').select('id,email,name,role_id,status,delivery,expires_at').eq('clinic_id', clinicId).eq('status', 'pending').order('created_at', { ascending: false });
  if (error) throw error;
  return data as TeamInvitation[];
}
export async function revokeTeamInvitation(id: string) {
  const { error } = await getSupabase().rpc('revoke_team_invitation', { p_id: id }); if (error) throw error;
}
