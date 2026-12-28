import { getSupabase } from './supabase';
import { historyPayload, type StoredHistory } from './patient-history-model';

export async function getPatientHistory(clinicId: string, patientId: string): Promise<StoredHistory | null> {
  const { data, error } = await getSupabase().rpc('get_patient_history',{ p_clinic_id: clinicId, p_patient_id: patientId }).maybeSingle<StoredHistory>();
  if (error) throw error;
  return data;
}
export async function savePatientHistory(payload: ReturnType<typeof historyPayload>): Promise<StoredHistory> {
  const { data, error } = await getSupabase().rpc('save_patient_history',payload).single<StoredHistory>();
  if (error) throw error;
  return data;
}
