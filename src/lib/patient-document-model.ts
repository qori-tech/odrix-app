import { isClinicalUploadUri } from './clinical-file-model.ts';
export const DOCUMENT_BUCKET='nego-patient-documents';
export const DOCUMENT_CATEGORIES=['Radiografía','Fotografía','Consentimiento','Otro'] as const;
export const DOCUMENT_MIMES=['application/pdf','image/jpeg','image/png','image/webp'] as const;
export type DocumentUpload={name:string;mime:string;size:number;url:string;requestKey:string;category:string;date:string;planId:string;note:string};
export type StoredDocument={id:string;clinic_id:string;patient_id:string;plan_id:string|null;original_name:string;mime:string;file_size:number;category:string;date:string;note:string;request_key:string;state:'pending'|'ready';created_by:string|null;created_at:string;ready_at:string|null;object_path:string};
export function validateDocument(file:DocumentUpload){
  if(!(DOCUMENT_MIMES as readonly string[]).includes(file.mime))return 'Usa PDF, JPG, PNG o WEBP.';
  if(!Number.isInteger(file.size)||file.size<1||file.size>20*1024*1024)return 'Cada archivo debe pesar entre 1 byte y 20 MB.';
  if(!file.name.trim()||file.name.trim().length>255)return 'Revisa el nombre del archivo (máximo 255 caracteres).';
  if(!isClinicalUploadUri(file.url))return 'Selecciona el archivo desde tu equipo.';
  if(!(DOCUMENT_CATEGORIES as readonly string[]).includes(file.category))return 'Selecciona una categoría válida.';
  if(file.note.trim().length>4000)return 'La descripción admite hasta 4000 caracteres.';
  const d=new Date(`${file.date}T12:00:00Z`);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(file.date)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==file.date||Number(file.date.slice(0,4))<1)return 'Revisa la fecha del documento.';
  return '';
}
export function documentPayload(clinicId:string,patientId:string,file:DocumentUpload){return{p_clinic_id:clinicId,p_patient_id:patientId,p_plan_id:file.planId||null,p_name:file.name.trim(),p_mime:file.mime,p_size:file.size,p_category:file.category,p_date:file.date,p_note:file.note.trim(),p_request_key:file.requestKey};}
export function documentMatches(row:StoredDocument,file:DocumentUpload){return row.original_name===file.name.trim()&&row.mime===file.mime&&row.file_size===file.size&&row.category===file.category&&row.date===file.date&&row.note===file.note.trim()&&(row.plan_id??'')===file.planId;}
export function documentError(error:unknown){
  const code=(error as{code?:string})?.code;
  if(['PGRST202','PGRST205','42P01'].includes(code??''))return 'Falta activar la migración de documentos en Supabase.';
  if(code==='42501')return 'No tienes acceso clínico a estos documentos.';
  if(code==='23503')return 'El tratamiento no corresponde a este paciente. Recarga los tratamientos.';
  if(code==='22023')return 'La subida no está completa o no coincide con su reserva. Revisa los archivos guardados.';
  return 'No se pudo completar la operación del documento. Revisa la conexión y vuelve a intentarlo.';
}
