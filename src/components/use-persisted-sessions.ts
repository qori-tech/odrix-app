import {useEffect,useRef,useState} from 'react';
import {listClinicalSessions,addClinicalSession} from '@/lib/session-repository';
import {sessionPayload,sessionError,validateSession,type SessionDraft,type StoredSession} from '@/lib/session-model';
import type {TimelineEntry} from './patient-treatment-timeline';
import {useActiveClinic} from './clinic-access';

export function usePersistedSessions(enabled:boolean,userId?:string,userName='Mi cuenta'){
  const {clinic}=useActiveClinic();const [attempt,setAttempt]=useState(0);
  const [snapshot,setSnapshot]=useState<{key:string;rows:StoredSession[];error:string}|null>(null);
  const [savingSessionKeys,setSaving]=useState<string[]>([]);const pending=useRef(new Set<string>());const generation=useRef(0);
  const key=`${clinic.id}:${attempt}:${enabled}`;const current=snapshot?.key===key?snapshot:null;
  useEffect(()=>{const version=++generation.current;
    if(enabled)void listClinicalSessions(clinic.id).then(rows=>{if(generation.current===version)setSnapshot({key,rows,error:''});})
      .catch(error=>{if(generation.current===version)setSnapshot({key,rows:[],error:sessionError(error)});});
    return()=>{generation.current+=1;};
  },[clinic.id,key,enabled]);
  const map=(row:StoredSession):TimelineEntry=>({id:row.id,date:row.date,kind:row.kind,procedure:row.procedure_text,area:row.area,notes:row.notes,followUp:row.follow_up,planId:row.plan_id??undefined,photoIds:[],dentist:row.recorded_by===userId?userName:row.recorded_name});
  const entries:Record<string,TimelineEntry[]>={};
  for(const row of current?.rows??[])(entries[row.patient_id]??=[]).push(map(row));
  const persistSession=async(patientId:string,draft:SessionDraft)=>{
    if(!enabled||!current||current.error)throw new Error('Carga las sesiones antes de registrar una atención.');
    if(pending.current.has(draft.requestKey))throw new Error('Esta atención ya se está guardando.');
    const validation=validateSession(draft);if(validation)throw new Error(validation);
    pending.current.add(draft.requestKey);setSaving([...pending.current]);const version=generation.current;
    try{
      const saved=await addClinicalSession(sessionPayload(clinic.id,patientId,draft));
      if(generation.current===version)setSnapshot(previous=>({key,error:'',rows:[saved,...(previous?.rows??[]).filter(row=>row.id!==saved.id)].sort((a,b)=>b.date.localeCompare(a.date)||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id))}));
      return map(saved);
    }catch(error){throw new Error(sessionError(error));}
    finally{pending.current.delete(draft.requestKey);if(generation.current===version)setSaving([...pending.current]);}
  };
  return {entries,sessionsLoading:enabled&&!current,sessionsError:current?.error??'',savingSessionKeys,persistSession,reloadSessions:()=>{if(!pending.current.size)setAttempt(value=>value+1);}};
}
