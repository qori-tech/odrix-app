import {getSupabase} from './supabase';
import {teamAddPayload,teamEditPayload,type StoredTeamMember} from './team-directory-model';
import type {MemberDraft,TeamMember} from '@/components/team-model';
import {teamRemovalPayload} from './team-removal-model';
export async function removeClinicMember(clinicId:string,member:TeamMember){const{data,error}=await getSupabase().rpc('remove_clinic_member',teamRemovalPayload(clinicId,member));if(error)throw error;if(data!==member.id)throw new Error('Removal was not confirmed');return data as string;}
export async function listClinicTeam(clinicId:string){const{data,error}=await getSupabase().rpc('list_clinic_team',{p_clinic_id:clinicId});if(error)throw error;return data as StoredTeamMember[];}
export async function addClinicMember(clinicId:string,requestId:string,roleId:string,draft:MemberDraft){const{data,error}=await getSupabase().rpc('add_clinic_member',teamAddPayload(clinicId,requestId,roleId,draft)).single<StoredTeamMember>();if(error)throw error;return data;}
export async function editClinicMember(clinicId:string,member:TeamMember,draft:MemberDraft){const{data,error}=await getSupabase().rpc('save_clinic_member',teamEditPayload(clinicId,member,draft)).single<StoredTeamMember>();if(error)throw error;return data;}
