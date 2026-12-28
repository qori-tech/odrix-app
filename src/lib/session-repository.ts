import {getSupabase} from './supabase';
import {sessionPayload,type StoredSession} from './session-model';
export async function listClinicalSessions(clinicId:string):Promise<StoredSession[]>{
  const rows:StoredSession[]=[];
  for(let start=0;;start+=500){
    const {data,error}=await getSupabase().rpc('get_clinical_sessions',{p_clinic_id:clinicId}).order('date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(start,start+499);
    if(error)throw error;rows.push(...(data??[]));if(!data||data.length<500)break;
  }return rows;
}
export async function addClinicalSession(payload:ReturnType<typeof sessionPayload>):Promise<StoredSession>{
  const {data,error}=await getSupabase().rpc('add_clinical_session',payload).single<StoredSession>();if(error)throw error;return data;
}
