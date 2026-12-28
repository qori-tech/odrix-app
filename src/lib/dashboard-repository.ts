import {getSupabase} from './supabase';
import type {ClinicDashboard} from './dashboard-model';
export async function getClinicDashboard(clinicId:string){const{data,error}=await getSupabase().rpc('get_clinic_dashboard',{p_clinic_id:clinicId});if(error)throw error;return data as ClinicDashboard;}
