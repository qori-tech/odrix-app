import { readClinicalUploadBytes } from './clinical-upload-file';
import {getSupabase} from './supabase';
import {DOCUMENT_BUCKET,documentPayload,documentMatches,validateDocument,type DocumentUpload,type StoredDocument} from './patient-document-model';
import {transferDocument} from './document-transfer';
export async function listPatientDocuments(clinicId:string,patientId:string):Promise<StoredDocument[]>{
  const rows:StoredDocument[]=[];
  for(let start=0;;start+=500){const{data,error}=await getSupabase().rpc('get_patient_documents',{p_clinic_id:clinicId,p_patient_id:patientId}).order('date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(start,start+499);if(error)throw error;rows.push(...(data??[]));if(!data||data.length<500)return rows;}
}
export async function finalizeDocument(id:string):Promise<StoredDocument>{const{data,error}=await getSupabase().rpc('finalize_patient_document',{p_document_id:id}).single<StoredDocument>();if(error)throw error;return data;}
export async function uploadPatientDocument(clinicId:string,patientId:string,file:DocumentUpload):Promise<StoredDocument>{
  const validation=validateDocument(file);if(validation)throw new Error(validation);
  const client=getSupabase();return transferDocument(file,{
    reserve:async()=>{const{data,error}=await client.rpc('reserve_patient_document',documentPayload(clinicId,patientId,file)).single<StoredDocument>();if(error)throw error;if(!documentMatches(data,file))throw{code:'22023'};return data;},
    read:()=>readClinicalUploadBytes(file.url),
    upload:(row,bytes)=>client.storage.from(DOCUMENT_BUCKET).upload(row.object_path,bytes,{contentType:file.mime,upsert:false}),finalize:finalizeDocument,
  });
}
export async function downloadPatientDocument(row:StoredDocument):Promise<Blob>{const{data,error}=await getSupabase().storage.from(DOCUMENT_BUCKET).download(row.object_path);if(error)throw error;return data;}
export async function discardDocument(row:StoredDocument){const client=getSupabase();const removed=await client.storage.from(DOCUMENT_BUCKET).remove([row.object_path]);if(removed.error)throw removed.error;const{error}=await client.rpc('discard_patient_document',{p_document_id:row.id});if(error)throw error;}
