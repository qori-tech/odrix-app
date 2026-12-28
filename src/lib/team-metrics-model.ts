import { parseAgendaDate } from './agenda-navigation.ts';

export type MemberMetrics = { user_id: string; patients: number | null; appointments: number | null };
export type TeamMetrics = { clinic_id: string; today: string; timezone: string; generated_at: string; permissions: { patients: boolean; agenda: boolean }; members: MemberMetrics[] };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function parseTeamMetrics(value: unknown, clinicId: string): TeamMetrics {
  const data = value as TeamMetrics;
  if (!data || !uuid.test(clinicId) || data.clinic_id !== clinicId || !parseAgendaDate(data.today) || typeof data.timezone !== 'string' || !data.timezone || data.timezone.length > 100 || typeof data.generated_at !== 'string' || !Number.isFinite(Date.parse(data.generated_at)) || typeof data.permissions?.patients !== 'boolean' || typeof data.permissions?.agenda !== 'boolean' || !Array.isArray(data.members)) throw new Error('Invalid team metrics response');
  const ids = new Set<string>();
  for (const row of data.members) {
    if (!row || typeof row.user_id !== 'string' || !uuid.test(row.user_id) || ids.has(row.user_id)) throw new Error('Invalid team metrics member');
    for (const [key, allowed] of [['patients', data.permissions.patients], ['appointments', data.permissions.agenda]] as const) {
      if (allowed ? !Number.isSafeInteger(row[key]) || row[key]! < 0 : row[key] !== null) throw new Error('Invalid team metrics count');
    }
    ids.add(row.user_id);
  }
  return { clinic_id: data.clinic_id, today: data.today, timezone: data.timezone, generated_at: data.generated_at, permissions: { ...data.permissions }, members: data.members.map(row => ({ user_id: row.user_id, patients: row.patients, appointments: row.appointments })) };
}
export function teamMetricsError(error: unknown): string {
  const code = (error as { code?: string })?.code;
  if (code === '42501') return 'No tienes acceso a las estadísticas de este equipo.';
  if (['PGRST202', 'PGRST205', '42P01', '42883'].includes(code ?? '')) return 'Falta aplicar la migración 023 de estadísticas del equipo.';
  if (code === '22023') return 'Revisa la zona horaria de la clínica antes de consultar las estadísticas.';
  return 'No se pudieron actualizar las estadísticas. Reintenta la consulta.';
}
