import {useEffect,useRef,useState} from 'react';
import {useActiveClinic} from './clinic-access';
import {useAuth} from './auth-provider';
import {listPatientBudgets,savePatientBudget,addPatientPayment} from '@/lib/finance-repository';
import {mapBudget,budgetPayload,paymentPayload,financeError,type StoredBudget,type BudgetDraft,type PaymentDraft} from '@/lib/finance-model';
export function useFinancialAccess(){const{clinic,roles,memberships}=useActiveClinic();const{session}=useAuth();const role=roles.find(r=>r.id===memberships.find(m=>m.user_id===session?.user.id)?.role_id);return clinic.owner_id===session?.user.id||!!(role?.permissions.includes('pacientes')&&role.permissions.includes('pagos'));}
export function usePatientFinances(patientId:string,onBusyChange:(busy:boolean)=>void){
 const{clinic}=useActiveClinic();const enabled=useFinancialAccess();const[attempt,setAttempt]=useState(0);const[snapshot,setSnapshot]=useState<{key:string;rows:StoredBudget[];error:string}|null>(null);const[busy,setBusy]=useState(false);const lock=useRef(false);const generation=useRef(0);
 const key=`${clinic.id}:${patientId}:${enabled}:${attempt}`;const current=snapshot?.key===key?snapshot:null;
 useEffect(()=>{const version=++generation.current;if(enabled)void listPatientBudgets(clinic.id,patientId).then(rows=>{if(version===generation.current)setSnapshot({key,rows,error:''});}).catch(error=>{if(version===generation.current)setSnapshot({key,rows:[],error:financeError(error)});});return()=>{generation.current+=1;};},[clinic.id,patientId,key,enabled]);
 useEffect(()=>()=>{if(lock.current)onBusyChange(false);},[onBusyChange]);
 const write=async(operation:'budget'|'payment',request:()=>Promise<StoredBudget>)=>{if(lock.current)throw new Error('Ya hay una operación en curso.');if(!enabled||!current||current.error)throw new Error('Carga los presupuestos antes de guardar.');lock.current=true;setBusy(true);onBusyChange(true);const version=generation.current;try{const saved=await request();if(version===generation.current)setSnapshot(previous=>({key,error:'',rows:[saved,...(previous?.rows??[]).filter(r=>r.id!==saved.id)]}));return mapBudget(saved);}catch(error){throw new Error(financeError(error,operation));}finally{lock.current=false;if(version===generation.current){setBusy(false);onBusyChange(false);}}};
 return{budgets:(current?.rows??[]).map(mapBudget),loading:enabled&&!current,error:enabled?current?.error??'':'No tienes permiso de pacientes y pagos.',busy,reload:()=>{if(!lock.current)setAttempt(v=>v+1);},persistBudget:(draft:BudgetDraft)=>write('budget',()=>savePatientBudget(budgetPayload(clinic.id,patientId,draft))),persistPayment:(budgetId:string,draft:PaymentDraft)=>write('payment',()=>addPatientPayment(paymentPayload(clinic.id,patientId,budgetId,draft)))};
}
