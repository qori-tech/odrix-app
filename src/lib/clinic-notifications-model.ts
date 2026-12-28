import { validateNotificationSettings, type NotificationSettings } from '../components/notification-settings.ts';
export type StoredClinicNotifications = { clinic_id: string; preferences: NotificationSettings; revision: number; updated_by: string | null; updated_at: string | null };
export function notificationPreferences(value: NotificationSettings): NotificationSettings {
  return { reminderTime: value.reminderTime, channels: { ...value.channels }, internal: { ...value.internal }, confirmations: { ...value.confirmations }, deadline: value.deadline };
}
export function notificationPayload(clinicId: string, value: NotificationSettings, revision: number) {
  const invalid = validateNotificationSettings(value);
  if (invalid) throw new Error(invalid);
  return { p_clinic_id: clinicId, p_preferences: notificationPreferences(value), p_expected_revision: revision };
}
export function notificationsError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (code === '42501') return 'Necesitas permiso de Configuración para consultar o guardar estas preferencias.';
  if (code === '40001') return 'Las preferencias cambiaron en otra pestaña. Descarta y recarga antes de guardar.';
  if (code === '22023' || code === '23514') return 'Revisa los canales, las reglas y los plazos de notificación.';
  if (code === 'PGRST202' || code === '42P01' || code === '42883') return 'Falta aplicar la migración 019 de notificaciones en Supabase.';
  return 'No se pudieron consultar o guardar las preferencias. Revisa la conexión y reintenta.';
}
