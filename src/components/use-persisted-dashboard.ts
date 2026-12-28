import {useCallback,useEffect,useRef,useState} from 'react';
import {useActiveClinic} from './clinic-access';
import {getClinicDashboard} from '@/lib/dashboard-repository';
import {dashboardError,type ClinicDashboard} from '@/lib/dashboard-model';
export function usePersistedDashboard(){const{clinic}=useActiveClinic();const[state,setState]=useState<{clinicId:string;data:ClinicDashboard|null;error:string}|null>(null);const[busy,setBusy]=useState(false);const lock=useRef(false);const generation=useRef(0);const current=state?.clinicId===clinic.id?state:null;
 const reloadDashboard=useCallback(async()=>{if(lock.current)return;lock.current=true;setBusy(true);const version=generation.current;try{const data=await getClinicDashboard(clinic.id);if(version===generation.current)setState({clinicId:clinic.id,data,error:''});}catch(error){if(version===generation.current)setState(previous=>({clinicId:clinic.id,data:(error as {code?:string})?.code==='42501'?null:previous?.clinicId===clinic.id?previous.data:null,error:dashboardError(error)}));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}},[clinic.id]);
 useEffect(()=>{generation.current+=1;lock.current=false;setState(null);void reloadDashboard();return()=>{generation.current+=1;};},[clinic.id,reloadDashboard]);
 return{dashboardData:current?.data??null,dashboardLoading:busy||!current,dashboardError:current?.error??'',reloadDashboard};
}
