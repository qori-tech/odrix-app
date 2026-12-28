import { parseAgendaDate } from './agenda-navigation.ts';
export type UpcomingAppointment = { patient_id: string; id: string; date: string; start_minute: number; status: 'pendiente' | 'confirmada'; timezone: string };
export type PatientAgenda = { clinic_id: string; generated_at: string; appointments: UpcomingAppointment[] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parsePatientAgenda(value: unknown, clinicId: string): PatientAgenda {
  const data = value as PatientAgenda;
  if (!data || !uuid.test(clinicId) || data.clinic_id !== clinicId || typeof data.generated_at !== 'string' || !Number.isFinite(Date.parse(data.generated_at)) || !Array.isArray(data.appointments)) throw new Error('Invalid patient agenda response');
  const patients = new Set<string>();const appointments = new Set<string>();
  for (const row of data.appointments) {
    if (!row || !uuid.test(row.patient_id) || !uuid.test(row.id) || patients.has(row.patient_id) || appointments.has(row.id) || !parseAgendaDate(row.date) || !Number.isInteger(row.start_minute) || row.start_minute < 0 || row.start_minute > 1439 || !['pendiente', 'confirmada'].includes(row.status) || typeof row.timezone !== 'string' || !row.timezone || row.timezone.length > 100) throw new Error('Invalid upcoming appointment');
    patients.add(row.patient_id);appointments.add(row.id);
  }
  return { clinic_id: data.clinic_id, generated_at: data.generated_at, appointments: data.appointments.map(({ patient_id, id, date, start_minute, status, timezone }) => ({ patient_id, id, date, start_minute, status, timezone })) };
}
export function nextVisitLabel(patientId: string | undefined, data: PatientAgenda | null, allowed: boolean, loading: boolean, error: string): string {
  if (!allowed) return 'Agenda restringida';
  if (error) return 'Agenda no disponible';
  if (loading || !data) return 'Consultando próxima cita…';
  const next = data.appointments.find(row => row.patient_id === patientId);
  if (!next) return 'Sin próxima cita';
  return `${next.date.split('-').reverse().join('/')} · ${String(Math.floor(next.start_minute / 60)).padStart(2, '0')}:${String(next.start_minute % 60).padStart(2, '0')} · ${next.status === 'confirmada' ? 'Confirmada' : 'Pendiente'}`;
}
export function assignedProfessional(assignedUserId: string | undefined, members: readonly { id: string; name: string; initials: string }[], loading: boolean, error: string) {
  if (!assignedUserId) return { dentist: 'Sin asignar', dentistInitials: '—' };
  if (error) return { dentist: 'Profesional no disponible', dentistInitials: '—' };
  if (loading) return { dentist: 'Consultando profesional…', dentistInitials: '—' };
  const member = members.find(row => row.id === assignedUserId);
  return { dentist: member?.name ?? 'Profesional no disponible', dentistInitials: member?.initials ?? '—' };
}
export function patientAgendaError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code === '42501') return 'Necesitas permisos de Pacientes y Agenda para consultar las próximas citas.';
  if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(code ?? '')) return 'Falta aplicar la migración 024 de próximas citas.';
  return 'No se pudieron consultar las próximas citas. Reintenta la consulta.';
}
