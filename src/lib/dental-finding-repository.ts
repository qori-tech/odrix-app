import { getSupabase } from './supabase';
import { findingPayload, type StoredFinding } from './dental-finding-model';

export async function listDentalFindings(clinicId: string, patientId: string): Promise<StoredFinding[]> {
  const rows: StoredFinding[] = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await getSupabase().rpc('get_patient_dental_findings',{ p_clinic_id: clinicId, p_patient_id: patientId })
      .order('date',{ ascending: false }).order('created_at',{ ascending: false }).order('id').range(start,start+499);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < 500) break;
  }
  return rows;
}
export async function addDentalFinding(payload: ReturnType<typeof findingPayload>): Promise<StoredFinding> {
  const { data, error } = await getSupabase().rpc('add_patient_dental_finding',payload).single<StoredFinding>();
  if (error) throw error;
  return data;
}
