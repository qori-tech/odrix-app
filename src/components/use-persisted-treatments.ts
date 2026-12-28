import { useEffect,useRef,useState } from 'react';
import { listTreatmentPlans,saveTreatmentPlan } from '@/lib/treatment-repository';
import { mapTreatment,treatmentError,treatmentPayload,validateTreatment,type StoredPlan,type TreatmentPlan } from '@/lib/treatment-model';
import { useActiveClinic } from './clinic-access';

export function usePersistedTreatments(enabled: boolean) {
  const { clinic }=useActiveClinic();
  const [snapshot,setSnapshot]=useState<{ key: string;rows: StoredPlan[];error: string }|null>(null);
  const [attempt,setAttempt]=useState(0);
  const [savingPlanIds,setSaving]=useState<string[]>([]);
  const [treatmentWriteError,setWriteError]=useState('');
  const pending=useRef(new Set<string>()); const generation=useRef(0);
  const key=`${clinic.id}:${attempt}:${enabled}`;
  const current=snapshot?.key===key?snapshot:null;
  useEffect(()=>{
    const version=++generation.current;
    if (enabled) void listTreatmentPlans(clinic.id).then(rows=>{ if (generation.current===version) setSnapshot({ key,rows,error: '' }); })
      .catch(error=>{ if (generation.current===version) setSnapshot({ key,rows: [],error: treatmentError(error) }); });
    return ()=>{ generation.current+=1; };
  },[clinic.id,key,enabled]);
  const treatmentPlans: Record<string,TreatmentPlan[]>={};
  for (const row of current?.rows??[]) (treatmentPlans[row.patient_id]??=[]).push(mapTreatment(row));
  const persistTreatment=async (patientId: string,plan: TreatmentPlan) => {
    if (!enabled || !current || current.error) throw new Error('Carga los tratamientos antes de guardar.');
    if (pending.current.has(plan.id)) throw new Error('Este tratamiento ya se está guardando.');
    const validation=validateTreatment(plan); if (validation) throw new Error(validation);
    pending.current.add(plan.id);setSaving([...pending.current]);
    const version=generation.current;
    try {
      const saved=await saveTreatmentPlan(treatmentPayload(clinic.id,patientId,plan));
      if (generation.current===version) { setSnapshot(previous=>({ key,error: '',rows: [saved,...(previous?.rows??[]).filter(row=>row.id!==saved.id)].sort((a,b)=>b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id)) }));setWriteError(''); }
      return mapTreatment(saved);
    } catch(error) { throw new Error(treatmentError(error)); }
    finally { pending.current.delete(plan.id);if (generation.current===version) setSaving([...pending.current]); }
  };
  const changeTreatmentStatus=async (patientId: string,plan: TreatmentPlan,status: TreatmentPlan['status'])=>{
    if(pending.current.has(plan.id))return;
    const version=generation.current;
    try { return await persistTreatment(patientId,{ ...plan,status }); }
    catch(error) { if(generation.current===version)setWriteError((error as Error).message); }
  };
  const reloadTreatments=()=>{ if (!pending.current.size) { setWriteError('');setAttempt(value=>value+1); } };
  return { treatmentPlans,treatmentsLoading: enabled&&!current,treatmentsError: current?.error??'',treatmentWriteError,savingPlanIds,persistTreatment,changeTreatmentStatus,reloadTreatments };
}
