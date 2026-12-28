import { getSupabase } from './supabase';
import { patientPayload, type StoredPatient } from './patient-model';

const columns = '*';
export async function listPatients(clinicId: string): Promise<StoredPatient[]> {
  // Page explicitly: PostgREST defaults to a bounded response, not the full table.
  const rows: StoredPatient[] = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await getSupabase().from('patients').select(columns).eq('clinic_id', clinicId).order('created_at', { ascending: false }).order('id').range(start, start + 499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }
  return rows;
}
export async function listPatientReasons(clinicId: string): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  for (let start = 0; ; start += 500) {
    const { data, error } = await getSupabase().from('patient_intakes').select('patient_id,reason').eq('clinic_id', clinicId).order('patient_id').range(start, start + 499);
    if (error) throw error;
    for (const item of data ?? []) result[item.patient_id] = item.reason;
    if (!data || data.length < 500) break;
  }
  return result;
}
export async function savePatient(payload: ReturnType<typeof patientPayload>): Promise<{ row: StoredPatient; reason: string }> {
  const client = getSupabase();
  const { data: id, error } = await client.rpc(payload.p_first_name!==undefined?'save_patient_identity':'save_patient', payload);
  if (error) throw error;
  const saved = await client.from('patients').select(columns).eq('clinic_id', payload.p_clinic_id).eq('id', id).single();
  if (saved.error) throw saved.error;
  let reason = '';
  if (payload.p_reason !== null) {
    const intake = await client.from('patient_intakes').select('reason').eq('clinic_id', payload.p_clinic_id).eq('patient_id', id).maybeSingle();
    if (intake.error) throw intake.error;
    reason = intake.data?.reason ?? '';
  }
  return { row: saved.data, reason };
}
