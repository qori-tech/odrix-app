import { useNativeTheme } from '@/components/native-theme';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { REMINDER_TYPES, reminderDraft, reminderError, reminderMatches, reminderPayload, validateReminder, type ReminderDraft, type StoredReminder } from '@/lib/reminder-model';
import { listPatientReminders, savePatientReminder } from '@/lib/reminder-repository';
import { ClinicalFormField as Field } from './clinical-form-field';
import { useActiveClinic } from './clinic-access';
import { appColor } from './app-colors';

const requestKey = () => `reminder-${Date.now()}-${Math.random().toString(36).slice(2)}`;
function localDate(zone: string) { try { return new Date().toLocaleDateString('en-CA', { timeZone: zone }); } catch { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' }); } }
const sort = (rows: StoredReminder[]) => [...rows].sort((a,b) => Number(a.done)-Number(b.done) || a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

export function PersistentReminders({ patientId, onBusyChange }: { patientId: string; onBusyChange: (busy: boolean) => void }) {
  const { themeStyle } = useNativeTheme();
  const { clinic } = useActiveClinic();
  const [attempt,setAttempt] = useState(0);
  const [snapshot,setSnapshot] = useState<{key:string;rows:StoredReminder[];error:string}|null>(null);
  const [draft,setDraft] = useState<ReminderDraft|null>(null);
  const [busy,setBusy] = useState(false); const lock=useRef(false); const generation=useRef(0);
  const [message,setMessage] = useState(''); const [error,setError] = useState('');
  const key=`${clinic.id}:${patientId}:${attempt}`; const current=snapshot?.key===key?snapshot:null;
  useEffect(() => { const version=++generation.current;
    void listPatientReminders(clinic.id,patientId).then(rows=>{if(version===generation.current)setSnapshot({key,rows:sort(rows),error:''});})
      .catch(failure=>{if(version===generation.current)setSnapshot({key,rows:[],error:reminderError(failure)});});
    return()=>{generation.current+=1;};
  },[clinic.id,patientId,key]);
  useEffect(()=>()=>{if(lock.current)onBusyChange(false);},[onBusyChange]);
  const field=(name:'title'|'date'|'type'|'note',value:string)=>{setDraft(d=>d?{...d,[name]:value}:null);setError('');};
  const save=async(value:ReminderDraft,editing:boolean)=>{
    if(lock.current || !current || current.error)return;
    const validation=validateReminder(value); if(validation){setError(validation);return;}
    lock.current=true;setBusy(true);onBusyChange(true);setError('');setMessage('');const version=generation.current;
    try {
      const saved=await savePatientReminder(reminderPayload(clinic.id,patientId,value));
      if(version!==generation.current)return;
      setSnapshot(previous=>({key,error:'',rows:sort([saved,...(previous?.rows??[]).filter(r=>r.id!==saved.id)])}));
      if(!reminderMatches(saved,value)) {
        if(editing)setDraft(d=>d?{...d,requestKey:requestKey()}:null);
        setError('Se recuperó un recordatorio ya guardado. Revisa la lista antes de crear otro.');return;
      }
      if(editing)setDraft(null);
      setMessage(editing?'Recordatorio guardado.':saved.done?'Tarea completada.':'Tarea reabierta.');
    } catch(failure) {if(version===generation.current)setError(reminderError(failure));}
    finally {lock.current=false;if(version===generation.current){setBusy(false);onBusyChange(false);}}
  };
  const today=localDate(clinic.timezone);
  return <View style={themeStyle(s.section)}>
    <View style={themeStyle(s.heading)}><View style={themeStyle({gap:4})}><Text style={themeStyle(s.title)}>Recordatorios</Text><Text style={themeStyle(s.muted)}>Seguimiento interno, sin envío de mensajes.</Text></View>
      <Action label="Crear recordatorio" disabled={busy||!current||!!current.error||!!draft} onPress={()=>{setDraft({title:'',date:today,type:'Control',note:'',done:false,requestKey:requestKey()});setError('');setMessage('');}}/>
    </View>
    <Action label={current?'Actualizar recordatorios':'Consultando recordatorios…'} secondary disabled={busy||!current} onPress={()=>{setAttempt(v=>v+1);setMessage('');}}/>
    {!current&&<Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>Cargando recordatorios…</Text>}
    {!!current?.error&&<Text accessibilityRole="alert" style={themeStyle(s.error)}>{current.error}</Text>}
    {!!error&&<Text accessibilityRole="alert" style={themeStyle(s.error)}>{error}</Text>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>{message}</Text>}
    {draft&&<View style={themeStyle([s.box,busy&&{pointerEvents:'none',opacity:.65}])}>
      <Text style={themeStyle(s.title)}>{draft.id?'Editar recordatorio':'Nuevo recordatorio'}</Text>
      <Field label="Tarea *" placeholder="Ej. contactar para próximo ajuste" maxLength={200} value={draft.title} onChangeText={v=>field('title',v)}/>
      <Field label="Fecha prevista *" inputType="date" placeholder="AAAA-MM-DD" value={draft.date} onChangeText={v=>field('date',v)}/>
      <Text style={themeStyle(s.muted)}>Tipo de recordatorio</Text><View style={themeStyle(s.actions)}>{REMINDER_TYPES.map(type=><Action key={type} label={type} secondary={draft.type!==type} disabled={busy} selected={draft.type===type} onPress={()=>field('type',type)}/>)}</View>
      <Field label="Notas" placeholder="Detalles para realizar el seguimiento" maxLength={4000} multiline value={draft.note} onChangeText={v=>field('note',v)}/>
      <View style={themeStyle(s.actions)}><Action label="Cancelar edición" secondary disabled={busy} onPress={()=>{setDraft(null);setError('');}}/><Action label={busy?'Guardando…':'Guardar recordatorio'} disabled={busy||!current||!!current.error} onPress={()=>void save(draft,true)}/></View>
    </View>}
    {current&&!current.error&&!current.rows.length&&!draft&&<View style={themeStyle(s.empty)}><Text style={themeStyle(s.muted)}>No hay recordatorios registrados.</Text></View>}
    {current?.rows.map(row=><View key={row.id} style={themeStyle(s.box)}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{row.title}</Text><Text style={themeStyle([s.badge,!row.done&&row.date<today&&s.overdue])}>{row.done?'Completado':row.date<today?'Vencido':row.date===today?'Hoy':'Pendiente'}</Text></View>
      <Text style={themeStyle(s.muted)}>{row.date} · {row.type}</Text>{!!row.note&&<Text style={themeStyle(s.text)}>{row.note}</Text>}
      <View style={themeStyle(s.actions)}><Action label="Editar" secondary disabled={busy||!!draft} onPress={()=>{setDraft(reminderDraft(row));setError('');setMessage('');}}/><Action label={row.done?'Reabrir tarea':'Marcar completado'} secondary={row.done} disabled={busy||!!draft} onPress={()=>void save({...reminderDraft(row),done:!row.done},false)}/></View>
    </View>)}
  </View>;
}
function Action({label,onPress,secondary,disabled,selected}:{label:string;onPress:()=>void;secondary?:boolean;disabled?:boolean;selected?:boolean}) {
  const { themeStyle } = useNativeTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{disabled, ...(selected===undefined?{}:{selected})}} disabled={disabled} onPress={onPress} style={themeStyle(({pressed})=>[s.button,secondary&&s.secondary,disabled&&{opacity:.5},pressed&&{opacity:.75}])}><Text style={themeStyle([s.buttonText,secondary&&s.secondaryText])}>{label}</Text></Pressable>;
}
const s=StyleSheet.create({
  section:{gap:16},heading:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12},title:{fontFamily:'Inter',fontSize:14,fontWeight:'600',color:appColor('#18181B','text')},muted:{fontFamily:'Inter',fontSize:12,lineHeight:19,color:appColor('#71717A','text')},text:{fontFamily:'Inter',fontSize:12,lineHeight:20,color:appColor('#52525B','text')},error:{fontFamily:'Inter',fontSize:12,lineHeight:20,color:appColor('#BE123C','text')},
  button:{minHeight:40,borderRadius:8,backgroundColor:appColor('#6D5DFB','surface'),paddingHorizontal:14,justifyContent:'center',alignItems:'center',alignSelf:'flex-start'},buttonText:{fontFamily:'Inter',fontSize:12,fontWeight:'500',color:appColor('#FFFFFF','text')},secondary:{backgroundColor:appColor('#F3F2F8','surface')},secondaryText:{color:appColor('#52525B','text')},actions:{flexDirection:'row',flexWrap:'wrap',gap:8},box:{borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:12,padding:18,gap:14},badge:{fontFamily:'Inter',fontSize:11,color:appColor('#6D5DFB','text'),backgroundColor:appColor('#EEECFF','surface'),paddingHorizontal:10,paddingVertical:5,borderRadius:6},overdue:{color:appColor('#BE3948','text'),backgroundColor:appColor('#FFF0F1','surface')},empty:{padding:24,borderRadius:12,backgroundColor:appColor('#F8F9FC','surface')},
});
