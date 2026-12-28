export type PatientHistory = { allergies: string; conditions: string; medication: string; surgery: string; dental: string; other: string; reviewed: boolean };
export type StoredHistory = PatientHistory & { clinic_id: string; patient_id: string; updated_at: string; updated_by: string | null; reviewed_at: string | null; reviewed_by: string | null };
export const emptyHistory = (): PatientHistory => ({ allergies: '', conditions: '', medication: '', surgery: '', dental: '', other: '', reviewed: false });
export function historyPayload(clinicId: string, patientId: string, history: PatientHistory, revision: string | null) {
  return { p_clinic_id: clinicId, p_patient_id: patientId, p_expected_updated_at: revision,
    p_allergies: history.allergies.trim(), p_conditions: history.conditions.trim(), p_medication: history.medication.trim(),
    p_surgery: history.surgery.trim(), p_dental: history.dental.trim(), p_other: history.other.trim(), p_reviewed: history.reviewed };
}
export function validateHistory(history: PatientHistory) {
  return Object.entries(history).some(([key, value]) => key !== 'reviewed' && typeof value === 'string' && value.length > 4000)
    ? 'Cada campo admite hasta 4000 caracteres.' : '';
}
export function historyError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === '40001') return 'Los antecedentes cambiaron en otra sesión. Recárgalos antes de volver a guardar; conserva tus cambios si los necesitas.';
  if (code === '42501') return 'No tienes acceso clínico a estos antecedentes.';
  if (['PGRST202','PGRST205','42P01'].includes(code ?? '')) return 'Falta activar la migración de antecedentes en Supabase.';
  return 'No se pudo completar la operación de antecedentes. Revisa la conexión e inténtalo de nuevo.';
}
