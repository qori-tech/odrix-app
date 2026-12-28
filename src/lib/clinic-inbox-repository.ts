import { getSupabase } from './supabase';
import { inboxReadPayload, parseClinicInbox } from './clinic-inbox-model';
export async function getClinicInbox(clinicId: string) {
  const { data, error } = await getSupabase().rpc('get_clinic_inbox', { p_clinic_id: clinicId });
  if (error) throw error;
  return parseClinicInbox(data);
}
export async function markClinicInboxRead(clinicId: string, ids: readonly string[]) {
  const { data, error } = await getSupabase().rpc('mark_clinic_inbox_read', inboxReadPayload(clinicId, ids));
  if (error) throw error;
  return parseClinicInbox(data);
}
