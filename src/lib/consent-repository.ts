import {getSupabase} from './supabase';
import type {consentPayload,StoredConsent,ConsentVersion} from './consent-model';
export async function listPatientConsents(clinicId:string,patientId:string):Promise<StoredConsent[]>{
 const rows:StoredConsent[]=[];for(let start=0;;start+=500){const{data,error}=await getSupabase().rpc('get_patient_consents',{p_clinic_id:clinicId,p_patient_id:patientId}).order('date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(start,start+499);if(error)throw error;rows.push(...(data??[]));if(!data||data.length<500)return rows;}
}
export async function savePatientConsent(payload:ReturnType<typeof consentPayload>):Promise<StoredConsent>{const{data,error}=await getSupabase().rpc('save_patient_consent',payload).single<StoredConsent>();if(error)throw error;return data;}
export async function listConsentVersions(clinicId:string,patientId:string,consentId:string):Promise<ConsentVersion[]>{
 const rows:ConsentVersion[]=[];for(let start=0;;start+=500){const{data,error}=await getSupabase().rpc('get_patient_consent_versions',{p_clinic_id:clinicId,p_patient_id:patientId,p_consent_id:consentId}).order('revision',{ascending:false}).range(start,start+499);if(error)throw error;rows.push(...(data??[]));if(!data||data.length<500)return rows;}
}
