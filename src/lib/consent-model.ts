export const CONSENT_DECISIONS=['Pendiente','Aceptado','Rechazado'] as const;
export const CONSENT_RELATIONSHIPS=['Paciente','Representante legal'] as const;
export type ConsentDraft={title:string;planId:string;decision:string;date:string;signer:string;relationship:string;note:string;documentId:string;requestKey:string;id?:string;revision?:number};
export type StoredConsent={id:string;clinic_id:string;patient_id:string;plan_id:string|null;title:string;decision:string;date:string;signer:string;relationship:string;note:string;document_id:string|null;request_key:string;revision:number;created_by:string|null;updated_by:string|null;created_at:string;updated_at:string};
export type ConsentVersion=Pick<StoredConsent,'title'|'plan_id'|'decision'|'date'|'signer'|'relationship'|'note'|'document_id'|'revision'>&{consent_id:string;recorded_by:string|null;recorded_at:string};
export function validateConsent(draft:ConsentDraft){
 const d=new Date(`${draft.date}T12:00:00Z`);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)||Number.isNaN(d.getTime())||d.toISOString().slice(0,10)!==draft.date||Number(draft.date.slice(0,4))<1)return 'Introduce una fecha válida: AAAA-MM-DD.';
 if(!draft.title.trim()||draft.title.trim().length>500)return 'El alcance debe tener entre 1 y 500 caracteres.';
 if(!(CONSENT_DECISIONS as readonly string[]).includes(draft.decision))return 'Selecciona una decisión válida.';
 if(!(CONSENT_RELATIONSHIPS as readonly string[]).includes(draft.relationship))return 'Selecciona paciente o representante legal.';
 if(draft.signer.trim().length>200||draft.note.trim().length>8000)return 'Revisa la longitud del nombre y las observaciones.';
 if(draft.decision!=='Pendiente'&&!draft.signer.trim())return 'Indica quién expresó la decisión.';
 if(draft.id&&(!Number.isInteger(draft.revision)||(draft.revision??0)<1))return 'Recarga la versión actual antes de editar.';
 return '';
}
export function consentPayload(clinicId:string,patientId:string,draft:ConsentDraft){return{p_clinic_id:clinicId,p_patient_id:patientId,p_plan_id:draft.planId||null,p_title:draft.title.trim(),p_decision:draft.decision,p_date:draft.date,p_signer:draft.signer.trim(),p_relationship:draft.relationship,p_note:draft.note.trim(),p_document_id:draft.documentId||null,p_request_key:draft.requestKey,p_consent_id:draft.id??null,p_expected_revision:draft.revision??null};}
export function consentDraft(row:StoredConsent):ConsentDraft{return{id:row.id,revision:row.revision,title:row.title,planId:row.plan_id??'',decision:row.decision,date:row.date,signer:row.signer,relationship:row.relationship,note:row.note,documentId:row.document_id??'',requestKey:row.request_key};}
export function consentMatches(row:StoredConsent,draft:ConsentDraft){return row.title===draft.title.trim()&&(row.plan_id??'')===draft.planId&&row.decision===draft.decision&&row.date===draft.date&&row.signer===draft.signer.trim()&&row.relationship===draft.relationship&&row.note===draft.note.trim()&&(row.document_id??'')===draft.documentId;}
export function consentError(error:unknown){const code=(error as{code?:string})?.code;
 if(code==='40001')return 'Otra persona modificó el consentimiento. Actualiza la lista, cancela el borrador y edita la versión actual.';
 if(code==='42501')return 'No tienes acceso clínico a los consentimientos de este paciente.';
 if(['PGRST202','PGRST205','42P01'].includes(code??''))return 'Falta activar la migración de consentimientos en Supabase.';
 if(code==='23503'||code==='22023')return 'Revisa el tratamiento y el documento: deben corresponder al paciente, estar confirmados y ser compatibles entre sí.';
 return 'No se pudo guardar o consultar el consentimiento. Revisa la conexión y vuelve a intentarlo.';
}
