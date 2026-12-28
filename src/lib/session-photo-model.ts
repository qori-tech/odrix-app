import { isClinicalUploadUri } from './clinical-file-model.ts';
export const PHOTO_BUCKET='nego-session-photos';
export const MAX_PHOTO_BYTES=20*1024*1024;
export type PhotoUpload={name:string;mime:string;size:number;url:string;requestKey:string};
export type SessionPhoto={id:string;clinic_id:string;patient_id:string;session_id:string;original_name:string;mime:string;file_size:number;request_key:string;state:'pending'|'ready';created_by:string|null;created_at:string;ready_at:string|null;object_path:string};
export function validatePhoto(photo:PhotoUpload){
  if(!['image/jpeg','image/png','image/webp'].includes(photo.mime))return 'Usa fotografías JPG, PNG o WEBP.';
  if(!Number.isInteger(photo.size)||photo.size<1||photo.size>MAX_PHOTO_BYTES)return 'Cada fotografía debe pesar entre 1 byte y 20 MB.';
  if(!photo.name.trim()||photo.name.trim().length>255)return 'Revisa el nombre de la fotografía (máximo 255 caracteres).';
  if(!isClinicalUploadUri(photo.url))return 'Selecciona la fotografía desde tu equipo.';
  return '';
}
export function photoPayload(clinicId:string,patientId:string,sessionId:string,photo:PhotoUpload){return{p_clinic_id:clinicId,p_patient_id:patientId,p_session_id:sessionId,p_name:photo.name.trim(),p_mime:photo.mime,p_size:photo.size,p_request_key:photo.requestKey};}
export function photoError(error:unknown){
  const code=(error as{code?:string})?.code;
  if(['PGRST202','PGRST205','42P01'].includes(code??''))return 'Falta activar la migración de fotografías en Supabase.';
  if(code==='42501')return 'No tienes permiso para acceder a estas fotografías.';
  if(code==='22023')return 'La subida aún no está completa o no coincide con la fotografía reservada.';
  return 'No se pudo completar la operación de la fotografía. Revisa la conexión y vuelve a intentarlo.';
}
