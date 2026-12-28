import {getSupabase} from './supabase';
import {serviceFromRow,servicePayload,type StoredService} from './services-model';
import type {ClinicService} from '@/components/service-model';
export async function listClinicServices(clinicId:string){const{data,error}=await getSupabase().rpc('list_clinic_services',{p_clinic_id:clinicId});if(error)throw error;return(data as StoredService[]).map(serviceFromRow);}
export async function saveClinicService(clinicId:string,service:ClinicService){const{data,error}=await getSupabase().rpc('save_clinic_service',servicePayload(clinicId,service)).single<StoredService>();if(error)throw error;return serviceFromRow(data);}
