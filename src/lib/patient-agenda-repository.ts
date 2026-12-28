import { getSupabase } from './supabase';
import { parsePatientAgenda } from './patient-agenda-model';
export async function getPatientAgenda(clinicId: string) {
  const { data, error } = await getSupabase().rpc('get_patient_upcoming_appointments', { p_clinic_id: clinicId });
  if (error) throw error;
  return parsePatientAgenda(data, clinicId);
}
