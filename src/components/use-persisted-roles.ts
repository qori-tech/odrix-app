import {useCallback,useEffect,useRef,useState} from 'react';
import {useActiveClinic} from './clinic-access';
import {useAuth} from './auth-provider';
import type {ClinicRole} from './role-model';
import {getClinicRoles,saveClinicRole,assignClinicRole} from '@/lib/roles-repository';
import {roleFromRow,roleError,type AccessSnapshot} from '@/lib/roles-model';
export function usePersistedRoles(){
 const{clinic}=useActiveClinic();const{session}=useAuth();const canManageRoles=clinic.owner_id===session?.user.id;
 const[state,setState]=useState<{clinicId:string;data:AccessSnapshot;error:string}|null>(null);const[busy,setBusy]=useState(false);const lock=useRef(false);const generation=useRef(0);
 const current=state?.clinicId===clinic.id?state:null;
 const reloadRoles=useCallback(async()=>{if(lock.current)return;lock.current=true;setBusy(true);const version=generation.current;try{const data=await getClinicRoles(clinic.id);if(version===generation.current)setState({clinicId:clinic.id,data,error:''});}catch(error){if(version===generation.current)setState(previous=>({clinicId:clinic.id,data:previous?.clinicId===clinic.id?previous.data:{roles:[],members:[]},error:roleError(error)}));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}},[clinic.id]);
 useEffect(()=>{generation.current+=1;lock.current=false;setState(null);void reloadRoles();return()=>{generation.current+=1;};},[clinic.id,reloadRoles]);
 const mutate=async<T,>(work:()=>Promise<T>,apply:(snapshot:AccessSnapshot,result:T)=>AccessSnapshot)=>{if(lock.current||!canManageRoles||!current||current.error)throw new Error('Recarga los roles y revisa tus permisos antes de guardar.');lock.current=true;setBusy(true);const version=generation.current;try{const result=await work();if(version!==generation.current)throw new Error('La clínica cambió.');setState(previous=>previous?{...previous,data:apply(previous.data,result)}:previous);return result;}catch(error){throw new Error(roleError(error));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}};
 const saveRole=(role:ClinicRole)=>mutate(()=>saveClinicRole(clinic.id,role),(snapshot,saved)=>({...snapshot,roles:[...snapshot.roles.filter(r=>r.id!==saved.id),saved]}));
 const assignRole=(memberId:string,roleId:string,revision:number)=>mutate(()=>assignClinicRole(clinic.id,memberId,roleId,revision),(snapshot,saved)=>({...snapshot,members:snapshot.members.map(member=>member.id===saved.user_id?{...member,role_id:saved.role_id,revision:saved.access_revision}:member)}));
 const roles=current?.data.roles.map(roleFromRow)??[];
 return{roles,memberRoles:Object.fromEntries((current?.data.members??[]).map(m=>[m.id,m.role_id])),accessMembers:(current?.data.members??[]).map(m=>({...m,initials:m.name.split(' ').filter(Boolean).map(part=>part[0]).slice(0,2).join('').toUpperCase(),role:roles.find(r=>r.id===m.role_id)?.name??'Sin rol'})),rolesLoading:busy||!current,rolesError:current?.error??'',canManageRoles,saveRole,assignRole,reloadRoles};
}
