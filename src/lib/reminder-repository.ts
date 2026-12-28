import { getSupabase } from './supabase';
import type { reminderPayload, StoredReminder } from './reminder-model';
export async function listPatientReminders(clinicId: string, patientId: string): Promise<StoredReminder[]> {
  const rows: StoredReminder[] = [];
  for (let start = 0; ; start += 500) {
    const { data, error } = await getSupabase().rpc('get_patient_reminders', { p_clinic_id: clinicId, p_patient_id: patientId }).order('done').order('date').order('id').range(start, start + 499);
    if (error) throw error;
    rows.push(...(data ?? [])); if (!data || data.length < 500) return rows;
  }
}
export async function savePatientReminder(payload: ReturnType<typeof reminderPayload>): Promise<StoredReminder> {
  const { data, error } = await getSupabase().rpc('save_patient_reminder', payload).single<StoredReminder>();
  if (error) throw error; return data;
}
