export const REMINDER_TYPES = ['Control', 'Confirmación', 'Seguimiento', 'Otro'] as const;
export type ReminderDraft = { title: string; date: string; type: string; note: string; done: boolean; requestKey: string; id?: string; updatedAt?: string };
export type StoredReminder = { id: string; clinic_id: string; patient_id: string; title: string; date: string; type: string; note: string; done: boolean; request_key: string; created_by: string | null; updated_by: string | null; created_at: string; updated_at: string; completed_at: string | null };
export function validateReminder(draft: ReminderDraft) {
  const parsed = new Date(`${draft.date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== draft.date) return 'Introduce una fecha válida: AAAA-MM-DD.';
  if (!draft.title.trim() || draft.title.trim().length > 200) return 'La tarea debe tener entre 1 y 200 caracteres.';
  if (draft.note.trim().length > 4000) return 'Las notas admiten hasta 4000 caracteres.';
  if (!(REMINDER_TYPES as readonly string[]).includes(draft.type)) return 'Selecciona un tipo de recordatorio válido.';
  if (typeof draft.done !== 'boolean') return 'Revisa el estado de la tarea.';
  if (draft.id && !draft.updatedAt) return 'Recarga el recordatorio antes de editarlo.';
  return '';
}
export function reminderPayload(clinicId: string, patientId: string, draft: ReminderDraft) {
  return { p_clinic_id: clinicId, p_patient_id: patientId, p_title: draft.title.trim(), p_date: draft.date, p_type: draft.type, p_note: draft.note.trim(), p_done: draft.done, p_request_key: draft.requestKey, p_reminder_id: draft.id ?? null, p_expected_updated_at: draft.updatedAt ?? null };
}
export function reminderDraft(row: StoredReminder): ReminderDraft { return { id: row.id, title: row.title, date: row.date, type: row.type, note: row.note, done: row.done, requestKey: row.request_key, updatedAt: row.updated_at }; }
export function reminderMatches(row: StoredReminder, draft: ReminderDraft) { return row.title === draft.title.trim() && row.date === draft.date && row.type === draft.type && row.note === draft.note.trim() && row.done === draft.done; }
export function reminderError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === '40001') return 'Otra persona modificó este recordatorio. Actualiza la lista y vuelve a editar su versión actual.';
  if (code === '42501') return 'No tienes acceso clínico a los recordatorios de este paciente.';
  if (['PGRST202', 'PGRST205', '42P01'].includes(code ?? '')) return 'Falta activar la migración de recordatorios en Supabase.';
  return 'No se pudo guardar o consultar el recordatorio. Revisa la conexión y vuelve a intentarlo.';
}
