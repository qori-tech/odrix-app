export type PatientStage = 'pendiente' | 'tratamiento' | 'concluido';
export type PatientContact = { firstName?: string; lastName?: string; document: string; birth: string; phone: string; email: string; emergency: string; reason: string };
export type StoredPatient = {
  id: string; clinic_id: string; name: string; document: string; birth: string | null;
  phone: string; email: string; emergency: string; stage: PatientStage;
  first_name?: string | null; last_name?: string | null;
  assigned_user_id: string | null; request_key: string; created_at: string; updated_at: string;
};
export function patientNames(name:string,contact?:Pick<PatientContact,'firstName'|'lastName'>) {
  if(contact?.firstName!==undefined&&contact.lastName!==undefined)return {firstName:contact.firstName,lastName:contact.lastName};
  // Legacy names have no recorded boundary. Preserve every word for the user to review.
  const [firstName='',...rest]=name.trim().split(/\s+/);
  return {firstName,lastName:rest.join(' ')};
}
export function patientFullName(firstName:string,lastName:string) {return `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g,' ').trim();}
export function validatePatientBasics(firstName:string,lastName:string,phone:string,email:string) {
  if(!firstName.trim())return 'Escribe el nombre del paciente.';
  if(!lastName.trim())return 'Escribe el apellido del paciente.';
  if(patientFullName(firstName,lastName).length>120)return 'El nombre y apellido deben tener hasta 120 caracteres en total.';
  if(!phone.trim())return 'Escribe el teléfono del paciente.';
  if(!/^[+\d\s().-]+$/.test(phone.trim())||phone.replace(/\D/g,'').length<7||phone.replace(/\D/g,'').length>15)return 'Revisa el teléfono: debe tener entre 7 y 15 dígitos.';
  if(email.trim()&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))return 'Introduce un correo electrónico válido.';
  return '';
}
export function patientInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length ? `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toLocaleUpperCase('es') : 'P';
}
export function patientError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if ((code==='PGRST202'||code==='42703')&&(error as {message?:string})?.message?.match(/save_patient_identity|first_name|last_name/))return 'Falta aplicar la actualización 029 de datos del paciente en Supabase.';
  if (code === '23505') return 'Este documento ya está registrado en tu clínica.';
  if (code === '40001') return 'La ficha cambió en otra sesión. Actualiza la lista y vuelve a intentarlo.';
  if (code === '42501') return 'No tienes permiso para realizar este cambio.';
  if (code === 'PGRST202' || code === 'PGRST205' || code === '42P01') return 'Falta activar la migración de pacientes en Supabase.';
  return 'No se pudo guardar el paciente. Revisa los datos y la conexión e inténtalo de nuevo.';
}
export function patientPayload(clinicId: string, patient: { id?: string; updatedAt?: string; requestKey: string; name: string; status: PatientStage; assignedUserId?: string; profile?: PatientContact }, clinical: boolean) {
  const profile = patient.profile;
  return { p_clinic_id: clinicId, p_patient_id: patient.id ?? null, p_expected_updated_at: patient.updatedAt ?? null,
    p_request_key: patient.requestKey, p_name: patient.name.trim(), p_stage: patient.status,
    p_document: profile?.document.trim() ?? '', p_birth: profile?.birth.trim() || null,
    p_phone: profile?.phone.trim() ?? '', p_email: profile?.email.trim().toLowerCase() ?? '',
    p_emergency: profile?.emergency.trim() ?? '', p_assigned_user_id: patient.assignedUserId ?? null,
    p_reason: clinical ? profile?.reason.trim() ?? '' : null,
    ...(profile?.firstName!==undefined&&profile.lastName!==undefined?{p_first_name:profile.firstName.trim(),p_last_name:profile.lastName.trim()}:{}) };
}
