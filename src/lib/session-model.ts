export const SESSION_KINDS=['Registro inicial','Control de evolución'] as const;
export type SessionDraft={requestKey:string;date:string;kind:string;procedure:string;area:string;notes:string;followUp:string;planId?:string};
export type StoredSession={id:string;clinic_id:string;patient_id:string;plan_id:string|null;date:string;kind:string;procedure_text:string;area:string;notes:string;follow_up:string;request_key:string;recorded_by:string|null;recorded_name:string;created_at:string};
export function validateSession(draft:SessionDraft){
  const d=new Date(`${draft.date}T12:00:00Z`);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==draft.date)return 'Introduce una fecha de atención válida: AAAA-MM-DD.';
  if(!(SESSION_KINDS as readonly string[]).includes(draft.kind))return 'Selecciona un tipo de atención válido.';
  if(!draft.procedure.trim()||!draft.notes.trim())return 'Completa el procedimiento y las observaciones de la atención.';
  if(draft.procedure.trim().length>500||draft.area.trim().length>160||draft.notes.trim().length>8000||draft.followUp.trim().length>4000)return 'Revisa la longitud de los campos de la atención.';
  return '';
}
export function sessionPayload(clinicId:string,patientId:string,draft:SessionDraft){
  return {p_clinic_id:clinicId,p_patient_id:patientId,p_plan_id:draft.planId||null,p_date:draft.date,p_kind:draft.kind,
    p_procedure:draft.procedure.trim(),p_area:draft.area.trim(),p_notes:draft.notes.trim(),p_follow_up:draft.followUp.trim(),p_request_key:draft.requestKey};
}
export function sessionError(error:unknown){
  const code=(error as {code?:string})?.code;
  if(code==='42501')return 'No tienes acceso clínico a las sesiones de este paciente.';
  if(['PGRST202','PGRST205','42P01'].includes(code??''))return 'Falta activar la migración de sesiones en Supabase.';
  if(code==='23503')return 'El tratamiento no corresponde a este paciente. Recarga los planes antes de guardar.';
  return 'No se pudo completar la operación de la sesión. Revisa los datos y la conexión.';
}
