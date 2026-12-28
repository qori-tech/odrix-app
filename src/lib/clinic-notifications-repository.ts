import { getSupabase } from './supabase';
import type { notificationPayload, StoredClinicNotifications } from './clinic-notifications-model';
export async function getClinicNotifications(clinicId: string): Promise<StoredClinicNotifications> {
  const { data, error } = await getSupabase().rpc('get_clinic_notification_settings', { p_clinic_id: clinicId }).single<StoredClinicNotifications>();
  if (error) throw error;
  return data;
}
export async function saveClinicNotifications(payload: ReturnType<typeof notificationPayload>): Promise<StoredClinicNotifications> {
  const { data, error } = await getSupabase().rpc('save_clinic_notification_settings', payload).single<StoredClinicNotifications>();
  if (error) throw error;
  return data;
}
