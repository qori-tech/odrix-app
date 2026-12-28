import { parseAgendaDate } from './agenda-navigation.ts';

export type InboxKind = 'appointment_created' | 'appointment_cancelled' | 'patient_created' | 'appointment_reminder' | 'daily_summary';
export type AgendaSummary = { total: number; pending: number; confirmed: number; completed: number };
export type InboxItem = { id: string; kind: InboxKind; created_at: string; read_at: string | null; name: string; date: string | null; start_minute: number | null; summary?: AgendaSummary | null };
export type ClinicInbox = { unread: number; items: InboxItem[] };
export const EMPTY_INBOX: ClinicInbox = { unread: 0, items: [] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseClinicInbox(value: unknown): ClinicInbox {
  const data = value as ClinicInbox;
  if (!data || !Number.isSafeInteger(data.unread) || data.unread < 0 || !Array.isArray(data.items) || data.items.length > 50) throw new Error('Invalid inbox response');
  const ids = new Set<string>();
  for (const row of data.items) {
    if (!row || !uuid.test(row.id) || ids.has(row.id) || !['appointment_created', 'appointment_cancelled', 'patient_created', 'appointment_reminder', 'daily_summary'].includes(row.kind) || typeof row.name !== 'string' || row.name.length > 160 || !Number.isFinite(Date.parse(row.created_at)) || (row.read_at !== null && !Number.isFinite(Date.parse(row.read_at))) || (row.date !== null && !/^\d{4}-\d{2}-\d{2}$/.test(row.date)) || (row.start_minute !== null && (!Number.isInteger(row.start_minute) || row.start_minute < 0 || row.start_minute > 1439)) || (row.kind === 'appointment_reminder' && (row.date === null || row.start_minute === null))) throw new Error('Invalid inbox item');
    if (row.date !== null && !parseAgendaDate(row.date)) throw new Error('Invalid inbox date');
    if (row.kind === 'daily_summary') {
      const summary = row.summary;
      if (!row.date || row.start_minute !== null || !summary || ![summary.total, summary.pending, summary.confirmed, summary.completed].every(count => Number.isSafeInteger(count) && count >= 0) || summary.total < 1 || summary.total !== summary.pending + summary.confirmed + summary.completed) throw new Error('Invalid agenda summary');
    } else if (row.summary != null) throw new Error('Unexpected agenda summary');
    ids.add(row.id);
  }
  if (data.unread < data.items.filter(row => !row.read_at).length) throw new Error('Invalid unread count');
  return { unread: data.unread, items: data.items.map(row => ({ ...row, ...(row.summary ? { summary: { ...row.summary } } : {}) })) };
}
export const inboxTitle = (kind: InboxKind) => ({ appointment_created: 'Nueva cita', appointment_cancelled: 'Cita cancelada', patient_created: 'Paciente nuevo', appointment_reminder: 'Recordatorio de cita', daily_summary: 'Resumen del día' })[kind];
export function inboxSummaryLabel(item: InboxItem): string {
  if (item.kind !== 'daily_summary' || !item.summary || !item.date) return '';
  const [year, month, day] = item.date.split('-');
  const { total, pending, confirmed } = item.summary;
  return `${day}/${month}/${year} · ${total} ${total === 1 ? 'cita' : 'citas'} · ${pending} pendientes · ${confirmed} confirmadas`;
}
export function inboxAppointmentLabel(item: InboxItem): string {
  if (item.kind !== 'appointment_reminder' || !item.date || item.start_minute === null) return '';
  const [year, month, day] = item.date.split('-');
  return `${day}/${month}/${year} · ${String(Math.floor(item.start_minute / 60)).padStart(2, '0')}:${String(item.start_minute % 60).padStart(2, '0')}`;
}
export const inboxTarget = (kind: InboxKind): '/agenda' | '/pacientes' => kind === 'patient_created' ? '/pacientes' : '/agenda';
export function inboxDestination(item: InboxItem) {
  if (item.kind !== 'patient_created' && parseAgendaDate(item.date)) return { pathname: '/agenda' as const, params: { fecha: item.date! } };
  return inboxTarget(item.kind);
}
export const visibleUnreadIds = (items: readonly InboxItem[]) => [...new Set(items.filter(row => !row.read_at).map(row => row.id))];
export function inboxReadPayload(clinicId: string, ids: readonly string[]) {
  if (!uuid.test(clinicId) || ids.length < 1 || ids.length > 50 || ids.some(id => !uuid.test(id))) throw new Error('Selecciona entre 1 y 50 avisos válidos.');
  return { p_clinic_id: clinicId, p_ids: [...new Set(ids)] };
}
export function inboxError(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
  if (code === '42501') return 'No tienes acceso a estos avisos. Actualiza la bandeja.';
  if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(String(code))) return 'Falta aplicar la migración 020 de notificaciones internas.';
  return 'No se pudieron actualizar los avisos. Revisa la conexión y reintenta.';
}
