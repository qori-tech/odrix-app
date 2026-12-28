import {getSupabase} from './supabase';
import {rolePayload,type AccessSnapshot,type StoredAccessRole} from './roles-model';
import type {ClinicRole} from '@/components/role-model';
export async function getClinicRoles(clinicId:string){const{data,error}=await getSupabase().rpc('get_clinic_roles',{p_clinic_id:clinicId});if(error)throw error;return data as AccessSnapshot;}
export async function saveClinicRole(clinicId:string,role:ClinicRole){const{data,error}=await getSupabase().rpc('save_clinic_role',rolePayload(clinicId,role)).single<StoredAccessRole>();if(error)throw error;return data;}
export async function assignClinicRole(clinicId:string,userId:string,roleId:string,revision:number){const{data,error}=await getSupabase().rpc('assign_clinic_role',{p_clinic_id:clinicId,p_user_id:userId,p_role_id:roleId,p_expected_revision:revision}).single<{user_id:string;role_id:string;access_revision:number}>();if(error)throw error;return data;}
