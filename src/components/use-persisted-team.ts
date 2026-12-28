import {useCallback,useEffect,useRef,useState} from 'react';
import {useActiveClinic} from './clinic-access';
import {useAuth} from './auth-provider';
import type {MemberDraft,TeamMember} from './team-model';
import {listClinicTeam,addClinicMember,editClinicMember,removeClinicMember} from '@/lib/team-directory-repository';
import {canRemoveClinicMember,teamRemovalError} from '@/lib/team-removal-model';
import {teamMemberFromRow,teamError} from '@/lib/team-directory-model';
export function usePersistedTeam(onAdded:()=>Promise<void>){
 const{clinic,roles,memberships}=useActiveClinic();const{session}=useAuth();const owner=clinic.owner_id===session?.user.id;const role=roles.find(r=>r.id===memberships.find(m=>m.user_id===session?.user.id)?.role_id);
 const canManageTeam=owner||!!role?.permissions.includes('equipo');
 const[state,setState]=useState<{clinicId:string;rows:TeamMember[];error:string}|null>(null);const[busy,setBusy]=useState(false);const lock=useRef(false);const generation=useRef(0);const current=state?.clinicId===clinic.id?state:null;
 const reloadTeam=useCallback(async()=>{if(lock.current)return;lock.current=true;setBusy(true);const version=generation.current;try{const rows=(await listClinicTeam(clinic.id)).map(teamMemberFromRow);if(version===generation.current)setState({clinicId:clinic.id,rows,error:''});}catch(error){if(version===generation.current)setState(previous=>({clinicId:clinic.id,rows:previous?.clinicId===clinic.id?previous.rows:[],error:teamError(error)}));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}},[clinic.id]);
 useEffect(()=>{generation.current+=1;lock.current=false;setState(null);void reloadTeam();return()=>{generation.current+=1;};},[clinic.id,reloadTeam]);
 const saveTeamMember=async(draft:MemberDraft,requestId:string,roleId:string,member?:TeamMember)=>{
  if(lock.current||!current||current.error||!canManageTeam||(!member&&!owner)||(member?.isOwner&&!owner))throw new Error('Recarga el equipo y revisa tus permisos antes de guardar.');lock.current=true;setBusy(true);const version=generation.current;
  try{const row=member?await editClinicMember(clinic.id,member,draft):await addClinicMember(clinic.id,requestId,roleId,draft);if(version!==generation.current)throw new Error('La clínica cambió.');const saved=teamMemberFromRow({...row,membership_created_at:row.membership_created_at??member?.membershipCreatedAt,access_revision:row.access_revision??member?.accessRevision,role_id:member?.accessRoleId??roleId,is_owner:member?.isOwner??false});setState(previous=>previous?{...previous,rows:[...previous.rows.filter(m=>m.id!==saved.id),saved].sort((a,b)=>a.name.localeCompare(b.name,'es'))}:previous);if(!member)await onAdded();return saved;}
  catch(error){throw new Error(teamError(error));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}
 };
 const removeTeamMember=async(member:TeamMember)=>{
  if(lock.current||!current||current.error||!canRemoveClinicMember(owner,session?.user.id,member))throw new Error('Solo el administrador propietario puede retirar a otro miembro.');
  lock.current=true;setBusy(true);const version=generation.current;
  try{await removeClinicMember(clinic.id,member);if(version!==generation.current)throw new Error('La clínica cambió.');setState(previous=>previous?{...previous,rows:previous.rows.filter(row=>row.id!==member.id)}:previous);await onAdded();}
  catch(error){throw new Error(teamRemovalError(error));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}
 };
 return{members:current?.rows??[],teamLoading:busy||!current,teamError:current?.error??'',canManageTeam,canAddTeam:owner,canRemoveTeam:owner,reloadTeam,saveTeamMember,removeTeamMember};
}
