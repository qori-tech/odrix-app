import {useCallback,useEffect,useRef,useState} from 'react';
import {useActiveClinic} from './clinic-access';
import {useAuth} from './auth-provider';
import type {ClinicService} from './service-model';
import {listClinicServices,saveClinicService} from '@/lib/services-repository';
import {serviceError} from '@/lib/services-model';
export function usePersistedServices(){
 const{clinic,roles,memberships}=useActiveClinic();const{session}=useAuth();
 const role=roles.find(r=>r.id===memberships.find(m=>m.user_id===session?.user.id)?.role_id);
 const canManageServices=clinic.owner_id===session?.user.id||!!role?.permissions.includes('configuracion');
 const[state,setState]=useState<{clinicId:string;rows:ClinicService[];ready:boolean;error:string}>({clinicId:clinic.id,rows:[],ready:false,error:''});
 const[busy,setBusy]=useState(false);const generation=useRef(0);const lock=useRef(false);
 const reloadServices=useCallback(async()=>{if(lock.current)return;lock.current=true;setBusy(true);const version=generation.current;
  try{const rows=await listClinicServices(clinic.id);if(version===generation.current)setState({clinicId:clinic.id,rows,ready:true,error:''});}
  catch(error){if(version===generation.current)setState(current=>({...current,error:serviceError(error)}));}
  finally{if(version===generation.current){lock.current=false;setBusy(false);}}
 },[clinic.id]);
 useEffect(()=>{generation.current+=1;lock.current=false;setState({clinicId:clinic.id,rows:[],ready:false,error:''});void reloadServices();return()=>{generation.current+=1;};},[clinic.id,reloadServices]);
 const current=state.clinicId===clinic.id?state:null;
 const saveService=async(service:ClinicService)=>{
  if(lock.current||!canManageServices||!current?.ready||current.error)throw new Error('Recarga el catálogo y revisa tus permisos antes de guardar.');
  lock.current=true;setBusy(true);const version=generation.current;
  try{const saved=await saveClinicService(clinic.id,service);if(version!==generation.current)throw new Error('La clínica cambió.');setState(previous=>({...previous,rows:[...previous.rows.filter(row=>row.id!==saved.id),saved].sort((a,b)=>a.name.localeCompare(b.name,'es'))}));return saved;}
  catch(error){throw new Error(serviceError(error));}
  finally{if(version===generation.current){lock.current=false;setBusy(false);}}
 };
 return{services:current?.rows??[],servicesLoading:busy||(!current?.ready&&!current?.error),servicesError:current?.error??'',servicesReady:!!current?.ready,canManageServices,saveService,reloadServices};
}
