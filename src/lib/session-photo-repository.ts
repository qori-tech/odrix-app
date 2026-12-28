import { readClinicalUploadBytes } from './clinical-upload-file';
import {getSupabase} from './supabase';
import {PHOTO_BUCKET,photoPayload,validatePhoto,type PhotoUpload,type SessionPhoto} from './session-photo-model';
import {transferSessionPhoto} from './session-photo-transfer';
export async function listSessionPhotos(clinicId:string,patientId:string):Promise<SessionPhoto[]>{
  const rows:SessionPhoto[]=[];
  for(let start=0;;start+=500){const{data,error}=await getSupabase().rpc('get_session_photos',{p_clinic_id:clinicId,p_patient_id:patientId}).order('created_at').order('id').range(start,start+499);if(error)throw error;rows.push(...(data??[]));if(!data||data.length<500)break;}return rows;
}
/** Clinic-wide metadata uses the existing clinical RLS policy; images stay private. */
export async function listClinicSessionPhotos(clinicId:string):Promise<SessionPhoto[]> {
  const rows:SessionPhoto[]=[];
  for(let start=0;;start+=500){
    const {data,error}=await getSupabase().from('session_photos').select('*').eq('clinic_id',clinicId).eq('state','ready').order('created_at',{ascending:false}).order('id').range(start,start+499);
    if(error)throw error;
    rows.push(...(data??[]));
    if(!data||data.length<500)break;
  }
  return rows;
}
export async function finalizePhoto(id:string):Promise<SessionPhoto>{const{data,error}=await getSupabase().rpc('finalize_session_photo',{p_photo_id:id}).single<SessionPhoto>();if(error)throw error;return data;}
export async function uploadSessionPhoto(clinicId:string,patientId:string,sessionId:string,photo:PhotoUpload):Promise<SessionPhoto>{
  const validation=validatePhoto(photo);if(validation)throw new Error(validation);
  const client=getSupabase();return transferSessionPhoto(photo,{
    reserve:async()=>{const{data,error}=await client.rpc('reserve_session_photo',photoPayload(clinicId,patientId,sessionId,photo)).single<SessionPhoto>();if(error)throw error;return data;},
    read:()=>readClinicalUploadBytes(photo.url),
    upload:(reserved,bytes)=>client.storage.from(PHOTO_BUCKET).upload(reserved.object_path,bytes,{contentType:photo.mime,upsert:false}),
    finalize:finalizePhoto,
  });
}
export async function downloadSessionPhoto(photo:SessionPhoto):Promise<Blob>{const{data,error}=await getSupabase().storage.from(PHOTO_BUCKET).download(photo.object_path);if(error)throw error;return data;}
export async function discardPhoto(photo:SessionPhoto){
  const client=getSupabase();const removed=await client.storage.from(PHOTO_BUCKET).remove([photo.object_path]);if(removed.error)throw removed.error;
  const{error}=await client.rpc('discard_session_photo',{p_photo_id:photo.id});if(error)throw error;
}
