export const PLAN_STATUSES = ['Planificado','En curso','Finalizado','Suspendido'] as const;
export type TreatmentPlan = { id: string; requestKey?: string; updatedAt?: string; title: string; diagnosis: string; area: string; objective: string; start: string; sessions: string; status: (typeof PLAN_STATUSES)[number]; dentist: string };
export type StoredPlan = { id: string; clinic_id: string; patient_id: string; title: string; diagnosis: string; area: string; objective: string; start: string; sessions: number | null; status: TreatmentPlan['status']; dentist: string; request_key: string; created_at: string; created_by: string | null; updated_at: string; updated_by: string | null };
export function validateTreatment(plan: TreatmentPlan) {
  if (!plan.title.trim() || !plan.diagnosis.trim() || !plan.dentist.trim()) return 'Completa nombre, diagnóstico y profesional responsable.';
  if (plan.title.trim().length>160 || plan.area.trim().length>160 || plan.dentist.trim().length>160 || plan.diagnosis.trim().length>4000 || plan.objective.trim().length>4000) return 'Revisa la longitud de los campos del tratamiento.';
  const date = new Date(`${plan.start}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(plan.start) || Number.isNaN(date.getTime()) || date.toISOString().slice(0,10)!==plan.start) return 'Introduce una fecha de inicio válida: AAAA-MM-DD.';
  if (plan.sessions && (!/^\d+$/.test(plan.sessions) || Number(plan.sessions)<1 || Number(plan.sessions)>10000)) return 'Indica entre 1 y 10000 sesiones, o deja el campo vacío.';
  if (!PLAN_STATUSES.includes(plan.status)) return 'Revisa el estado del tratamiento.';
  return '';
}
export function treatmentPayload(clinicId: string,patientId: string,plan: TreatmentPlan) {
  return { p_clinic_id: clinicId,p_patient_id: patientId,p_plan_id: plan.updatedAt ? plan.id : null,
    p_expected_updated_at: plan.updatedAt ?? null,p_request_key: plan.requestKey ?? plan.id,
    p_title: plan.title.trim(),p_diagnosis: plan.diagnosis.trim(),p_area: plan.area.trim(),p_objective: plan.objective.trim(),
    p_start: plan.start,p_sessions: plan.sessions ? Number(plan.sessions) : null,p_status: plan.status,p_dentist: plan.dentist.trim() };
}
export function mapTreatment(row: StoredPlan): TreatmentPlan {
  return { id: row.id,requestKey: row.request_key,updatedAt: row.updated_at,title: row.title,diagnosis: row.diagnosis,area: row.area,objective: row.objective,start: row.start,sessions: row.sessions?.toString() ?? '',status: row.status,dentist: row.dentist };
}
export function treatmentError(error: unknown) {
  const code=(error as { code?: string })?.code;
  if (code==='40001') return 'El tratamiento cambió en otra sesión. Conserva tus cambios y recarga antes de guardar.';
  if (code==='42501') return 'No tienes acceso clínico a este tratamiento.';
  if (['PGRST202','PGRST205','42P01'].includes(code??'')) return 'Falta activar la migración de tratamientos en Supabase.';
  return 'No se pudo completar la operación del tratamiento. Revisa los datos y la conexión.';
}
