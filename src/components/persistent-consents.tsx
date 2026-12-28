import { useNativeTheme } from '@/components/native-theme';
import {useCallback,useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {CONSENT_DECISIONS,CONSENT_RELATIONSHIPS,consentDraft,consentError,consentMatches,consentPayload,validateConsent,type ConsentDraft,type StoredConsent,type ConsentVersion} from '@/lib/consent-model';
import {listPatientConsents,savePatientConsent,listConsentVersions} from '@/lib/consent-repository';
import {listPatientDocuments} from '@/lib/patient-document-repository';
import {documentError,type StoredDocument} from '@/lib/patient-document-model';
import type {TreatmentPlan} from '@/lib/treatment-model';
import {useActiveClinic} from './clinic-access';
import {ClinicalFormField as Field} from './clinical-form-field';
import {PatientDocumentUpload} from './patient-document-upload';
import {PrivatePatientDocument} from './private-patient-document';
import {appColor} from './app-colors';
const requestKey=()=>`consent-${Date.now()}-${Math.random().toString(36).slice(2)}`;
function today(zone:string){try{return new Date().toLocaleDateString('en-CA',{timeZone:zone});}catch{return new Date().toLocaleDateString('en-CA',{timeZone:'America/Caracas'});}}
function recordedDate(value:string,zone:string){try{return new Date(value).toLocaleString('es',{timeZone:zone,dateStyle:'medium',timeStyle:'short'});}catch{return value.slice(0,10);}}
export function PersistentConsents({patientId,plans,plansUnavailable,onBusyChange}:{patientId:string;plans:TreatmentPlan[];plansUnavailable:boolean;onBusyChange:(busy:boolean)=>void}){
  const { themeStyle } = useNativeTheme();
 const {clinic}=useActiveClinic();const [attempt,setAttempt]=useState(0);const [fileAttempt,setFileAttempt]=useState(0);
 const [snapshot,setSnapshot]=useState<{key:string;rows:StoredConsent[];error:string}|null>(null);
 const [files,setFiles]=useState<{key:string;rows:StoredDocument[];error:string}|null>(null);
 const [draft,setDraft]=useState<ConsentDraft|null>(null);const [error,setError]=useState('');const [message,setMessage]=useState('');const [busy,setBusy]=useState(false);const [historyId,setHistoryId]=useState('');
 const tasks=useRef(new Set<string>());const generation=useRef(0);const key=`${clinic.id}:${patientId}:${attempt}`;const fileKey=`${clinic.id}:${patientId}:${fileAttempt}`;
 const current=snapshot?.key===key?snapshot:null;const documents=files?.key===fileKey?files:null;
 useEffect(()=>{const version=++generation.current;void listPatientConsents(clinic.id,patientId).then(rows=>{if(version===generation.current)setSnapshot({key,rows,error:''});}).catch(failure=>{if(version===generation.current)setSnapshot({key,rows:[],error:consentError(failure)});});return()=>{generation.current+=1;};},[clinic.id,patientId,key]);
 useEffect(()=>{let active=true;void listPatientDocuments(clinic.id,patientId).then(rows=>{if(active)setFiles({key:fileKey,rows,error:''});}).catch(failure=>{if(active)setFiles({key:fileKey,rows:[],error:documentError(failure)});});return()=>{active=false;};},[clinic.id,patientId,fileKey]);
 const reportBusy=useCallback((id:string,value:boolean)=>{if(value)tasks.current.add(id);else tasks.current.delete(id);setBusy(tasks.current.size>0);onBusyChange(tasks.current.size>0);},[onBusyChange]);
 useEffect(()=>{const managed=tasks.current;return()=>{if(managed.size)onBusyChange(false);};},[onBusyChange]);
 const refreshFiles=useCallback(()=>setFileAttempt(v=>v+1),[]);
 const field=(name:keyof ConsentDraft,value:string)=>{setDraft(d=>d?{...d,[name]:value}:null);setError('');};
 const eligible=(documents?.rows??[]).filter(row=>row.state==='ready'&&row.category==='Consentimiento'&&(!row.plan_id||row.plan_id===draft?.planId));
 const save=async()=>{
  if(!draft||tasks.current.size||!current||current.error)return;
  const validation=validateConsent(draft);if(validation){setError(validation);return;}
  if(draft.planId&&plansUnavailable){setError('Recarga los tratamientos antes de guardar esta asociación.');return;}
  if(draft.documentId&&(!documents||documents.error||!eligible.some(row=>row.id===draft.documentId))){setError('Selecciona un documento confirmado y compatible con el tratamiento.');return;}
  reportBusy('save',true);setError('');setMessage('');const version=generation.current;
  try{const saved=await savePatientConsent(consentPayload(clinic.id,patientId,draft));if(version!==generation.current)return;
   setSnapshot(previous=>({key,error:'',rows:[saved,...(previous?.rows??[]).filter(row=>row.id!==saved.id)].sort((a,b)=>b.date.localeCompare(a.date)||b.created_at.localeCompare(a.created_at)||a.id.localeCompare(b.id))}));
   if(!consentMatches(saved,draft)){setDraft(d=>d?{...d,requestKey:requestKey()}:null);setError('Se recuperó un consentimiento ya guardado. Revisa la lista antes de crear otro.');return;}
   setDraft(null);setMessage('Consentimiento guardado.');
  }catch(failure){if(version===generation.current)setError(consentError(failure));}
  finally{if(version===generation.current)reportBusy('save',false);}
 };
 return <View style={themeStyle(s.section)}>
  <View style={themeStyle(s.heading)}><View style={themeStyle({gap:4})}><Text style={themeStyle(s.title)}>Consentimientos</Text><Text style={themeStyle(s.muted)}>Decisión registrada y documento asociado.</Text></View><Action label="Registrar consentimiento" primary disabled={busy||!current||!!current.error||!!draft} onPress={()=>{setDraft({title:'',planId:'',decision:'Pendiente',date:today(clinic.timezone),signer:'',relationship:'Paciente',note:'',documentId:'',requestKey:requestKey()});setError('');setMessage('');}}/></View>
  <Action label={current?'Actualizar consentimientos':'Consultando consentimientos…'} disabled={busy||!current} onPress={()=>{setAttempt(v=>v+1);setMessage('');}}/>
  {!current&&<Text style={themeStyle(s.muted)} accessibilityLiveRegion="polite">Cargando consentimientos…</Text>}
  {!!current?.error&&<Text style={themeStyle(s.error)} accessibilityRole="alert">{current.error}</Text>}{!!error&&<Text style={themeStyle(s.error)} accessibilityRole="alert">{error}</Text>}{!!message&&<Text style={themeStyle(s.muted)} accessibilityLiveRegion="polite">{message}</Text>}
  {!!documents?.error&&<Text style={themeStyle(s.error)} accessibilityRole="alert">{documents.error}</Text>}
  {draft&&<View style={themeStyle(s.box)}><View style={themeStyle([{gap:14},busy&&{pointerEvents:'none',opacity:.6}])}><Text style={themeStyle(s.title)}>{draft.id?'Editar consentimiento':'Nuevo consentimiento'}</Text>
    <Field label="Procedimiento o alcance *" placeholder="Ej. tratamiento de ortodoncia" maxLength={500} value={draft.title} onChangeText={v=>field('title',v)}/>
    <Text style={themeStyle(s.muted)}>Tratamiento asociado</Text><View style={themeStyle(s.choices)}><Action label="General" selected={!draft.planId} disabled={busy} onPress={()=>field('planId','')}/>{!plansUnavailable&&plans.map(plan=><Action key={plan.id} label={plan.title} selected={draft.planId===plan.id} disabled={busy} onPress={()=>field('planId',plan.id)}/>)}</View>
    {plansUnavailable&&<Text style={themeStyle(s.muted)}>Tratamientos no disponibles. Puedes registrar un consentimiento general.</Text>}
    <Text style={themeStyle(s.muted)}>Decisión registrada</Text><View style={themeStyle(s.choices)}>{CONSENT_DECISIONS.map(value=><Action key={value} label={value} selected={draft.decision===value} disabled={busy} onPress={()=>field('decision',value)}/>)}</View>
    <View style={themeStyle(s.grid)}><Field grid label="Fecha *" inputType="date" placeholder="AAAA-MM-DD" value={draft.date} onChangeText={v=>field('date',v)}/><Field grid label="Paciente o representante" placeholder="Nombre de quien expresa la decisión" maxLength={200} value={draft.signer} onChangeText={v=>field('signer',v)}/></View>
    <View style={themeStyle(s.choices)}>{CONSENT_RELATIONSHIPS.map(value=><Action key={value} label={value} selected={draft.relationship===value} disabled={busy} onPress={()=>field('relationship',value)}/>)}</View>
    <Field label="Observaciones de la conversación" placeholder="Alcance, alternativas y observaciones" maxLength={8000} multiline value={draft.note} onChangeText={v=>field('note',v)}/>
    <Text style={themeStyle(s.muted)}>Documento adjunto (opcional)</Text><View style={themeStyle(s.choices)}><Action label="Sin adjunto" selected={!draft.documentId} disabled={busy} onPress={()=>field('documentId','')}/>{eligible.map(doc=><Action key={doc.id} label={doc.original_name} selected={draft.documentId===doc.id} disabled={busy} onPress={()=>field('documentId',doc.id)}/>)}</View>
    {!!draft.documentId&&!eligible.some(doc=>doc.id===draft.documentId)&&<Text style={themeStyle(s.error)}>El adjunto no está disponible o no es compatible. Actualiza documentos o selecciona otro.</Text>}
    {!documents&&<Text style={themeStyle(s.muted)}>Consultando adjuntos…</Text>}
    <Action label="Actualizar documentos" disabled={busy||!documents} onPress={refreshFiles}/>
  </View>
  <PatientDocumentUpload clinicId={clinic.id} patientId={patientId} metadata={{category:'Consentimiento',date:draft.date,planId:draft.planId,note:draft.title}} disabled={busy||!documents||!!documents.error||(!!draft.planId&&plansUnavailable)} onChanged={refreshFiles} onBusy={reportBusy}/>
  <Text style={themeStyle(s.muted)}>Tras subir un archivo, selecciónalo como adjunto. Las subidas pendientes se gestionan en Documentos.</Text>
  <Text style={themeStyle(s.muted)}>Este registro no captura firmas electrónicas.</Text>
  <View style={themeStyle(s.choices)}><Action label="Cancelar edición" disabled={busy} onPress={()=>{setDraft(null);setError('');}}/><Action label={busy?'Guardando…':'Guardar consentimiento'} primary disabled={busy||!current||!!current.error} onPress={()=>void save()}/></View>
  </View>}
  {current&&!current.error&&!current.rows.length&&!draft&&<Text style={themeStyle(s.muted)}>No hay consentimientos registrados.</Text>}
  {current?.rows.map(row=><View key={row.id} style={themeStyle(s.box)}><ConsentDetails data={row} plans={plans} documents={documents?.rows??[]}/>
    <Text style={themeStyle(s.muted)}>Versión {row.revision}</Text><View style={themeStyle(s.choices)}><Action label="Editar registro" disabled={busy||!!draft} onPress={()=>{setDraft(consentDraft(row));setError('');setMessage('');}}/><Action label={historyId===row.id?'Ocultar versiones':'Ver versiones'} onPress={()=>setHistoryId(value=>value===row.id?'':row.id)}/></View>
    {historyId===row.id&&<ConsentHistory key={`${row.id}-${row.revision}`} clinicId={clinic.id} patientId={patientId} consentId={row.id} plans={plans} documents={documents?.rows??[]}/>}
  </View>)}
 </View>;
}
function ConsentDetails({data,plans,documents}:{data:Pick<StoredConsent,'title'|'decision'|'date'|'signer'|'relationship'|'plan_id'|'note'|'document_id'>;plans:TreatmentPlan[];documents:StoredDocument[]}){
  const { themeStyle } = useNativeTheme();
 const doc=documents.find(row=>row.id===data.document_id&&row.state==='ready');
 return <><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{data.title}</Text><Text style={themeStyle(s.badge)}>{data.decision}</Text></View><Text style={themeStyle(s.muted)}>{data.date}{data.signer?` · ${data.signer} (${data.relationship})`:''}</Text>{!!data.plan_id&&<Text style={themeStyle(s.muted)}>Tratamiento: {plans.find(plan=>plan.id===data.plan_id)?.title??'Tratamiento asociado'}</Text>}{!!data.note&&<Text style={themeStyle(s.text)}>{data.note}</Text>}{doc?<><Text style={themeStyle(s.muted)}>Adjunto: {doc.original_name}</Text><PrivatePatientDocument key={doc.id} document={doc}/></>:<Text style={themeStyle(s.muted)}>{data.document_id?'Adjunto no disponible. Actualiza documentos.':'Sin documento adjunto'}</Text>}</>;
}
function ConsentHistory({clinicId,patientId,consentId,plans,documents}:{clinicId:string;patientId:string;consentId:string;plans:TreatmentPlan[];documents:StoredDocument[]}){
  const { themeStyle } = useNativeTheme();
 const {clinic}=useActiveClinic();
 const [snapshot,setSnapshot]=useState<{rows:ConsentVersion[];error:string}|null>(null);const [attempt,setAttempt]=useState(0);
 useEffect(()=>{let valid=true;void listConsentVersions(clinicId,patientId,consentId).then(rows=>{if(valid)setSnapshot({rows,error:''});}).catch(error=>{if(valid)setSnapshot({rows:[],error:consentError(error)});});return()=>{valid=false;};},[clinicId,patientId,consentId,attempt]);
 return <View style={themeStyle(s.section)}><Text style={themeStyle(s.title)}>Historial de versiones</Text>{!snapshot&&<Text style={themeStyle(s.muted)}>Cargando versiones…</Text>}{!!snapshot?.error&&<><Text style={themeStyle(s.error)} accessibilityRole="alert">{snapshot.error}</Text><Action label="Reintentar versiones" onPress={()=>{setSnapshot(null);setAttempt(v=>v+1);}}/></>}{snapshot?.rows.map(row=><View key={row.revision} style={themeStyle(s.box)}><Text style={themeStyle(s.muted)}>Versión {row.revision} · {recordedDate(row.recorded_at,clinic.timezone)}</Text><ConsentDetails data={row} plans={plans} documents={documents}/></View>)}</View>;
}
function Action({label,onPress,selected,disabled,primary}:{label:string;onPress:()=>void;selected?:boolean;disabled?:boolean;primary?:boolean}){
  const { themeStyle } = useNativeTheme();return <Pressable accessibilityRole="button" accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress} style={themeStyle([s.choice,selected&&s.selected,primary&&s.primary,disabled&&{opacity:.5}])}><Text style={themeStyle([s.text,selected&&{color:appColor('#6D5DFB')},primary&&{color:appColor('#FFFFFF')}])}>{label}</Text></Pressable>;}
const s=StyleSheet.create({section:{gap:18},heading:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:12},title:{fontFamily:'Inter',fontSize:14,fontWeight:'600',color:appColor('#18181B')},muted:{fontFamily:'Inter',fontSize:12,lineHeight:19,color:appColor('#71717A')},text:{fontFamily:'Inter',fontSize:12,lineHeight:20,color:appColor('#52525B')},error:{fontFamily:'Inter',fontSize:12,lineHeight:20,color:appColor('#BE123C')},box:{gap:14,padding:18,borderWidth:1,borderRadius:12,borderColor:appColor('#E4E4E7','border')},grid:{flexDirection:'row',flexWrap:'wrap',gap:18},choices:{flexDirection:'row',flexWrap:'wrap',gap:8},choice:{minHeight:40,paddingHorizontal:12,paddingVertical:8,justifyContent:'center',borderRadius:8,backgroundColor:appColor('#F4F4F7','surface'),alignSelf:'flex-start',maxWidth:'100%'},selected:{backgroundColor:appColor('#EEECFF','surface'),borderWidth:1,borderColor:appColor('#B7ACFC','border')},primary:{backgroundColor:appColor('#6D5DFB','surface')},badge:{fontFamily:'Inter',fontSize:11,color:appColor('#6D5DFB'),backgroundColor:appColor('#EEECFF','surface'),padding:6,borderRadius:6}});
