import { useNativeTheme } from '@/components/native-theme';
import { appColor } from '@/components/app-colors';
import { useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ClinicalFormField as Field } from './clinical-form-field';
import type { DentalFinding } from './patient-odontogram';
import type { PatientHistory } from '@/lib/patient-history-model';
import { validateTreatment,type TreatmentPlan } from '@/lib/treatment-model';
import { patientNames, validatePatientBasics, type PatientContact } from '@/lib/patient-model';
export type { TreatmentPlan } from '@/lib/treatment-model';

export type ClinicalTab = 'ficha' | 'antecedentes' | 'odontograma' | 'tratamientos' | 'evolucion' | 'recordatorios' | 'documentos' | 'consentimientos' | 'presupuestos';
export const CLINICAL_TABS: { key: ClinicalTab; label: string }[] = [{ key: 'ficha', label: 'Ficha' }, { key: 'antecedentes', label: 'Antecedentes' }, { key: 'tratamientos', label: 'Tratamientos' }, { key: 'evolucion', label: 'Evolución' }, { key: 'recordatorios', label: 'Recordatorios' }, { key: 'documentos', label: 'Galería de fotos' }, { key: 'consentimientos', label: 'Consentimientos' }, { key: 'presupuestos', label: 'Presupuestos y pagos' }];
export type Profile = PatientContact;
type History = PatientHistory;
type Reminder = { id: string; title: string; date: string; type: string; note: string; done: boolean };
export type ClinicalData = { profile: Profile; history: History; plans: TreatmentPlan[]; reminders: Reminder[]; odontogram: DentalFinding[] };
const emptyData = (): ClinicalData => ({ profile: { document: '', birth: '', phone: '', email: '', emergency: '', reason: '' }, history: { allergies: '', conditions: '', medication: '', surgery: '', dental: '', other: '', reviewed: false }, plans: [], reminders: [], odontogram: [] });
export function useClinicalRecords() { return useState<Record<string, ClinicalData>>({}); }
export const getClinicalData = (records: Record<string, ClinicalData>, name: string, initialProfile?: Profile) => records[name] ?? { ...emptyData(), ...(initialProfile ? { profile: initialProfile } : {}) };
export const todayLocal = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });
const id = () => `${Date.now()}-${Math.random()}`;
export function validDate(date: string) { const d = new Date(`${date}T12:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date; }

export function PatientClinicalSections({ name, patientName = name, dentist, tab, records, setRecords, onRecord, visits, initialProfile, onSaveProfile, onProfileSavedNext, canClinical = true }: {
  name: string; dentist: string; tab: ClinicalTab; records: Record<string, ClinicalData>; setRecords: Dispatch<SetStateAction<Record<string, ClinicalData>>>;
  onRecord: (planId: string) => void; visits: (planId: string) => number;
  initialProfile?: Profile; patientName?: string;
  onSaveProfile?: (profile: Profile) => Promise<void>; onProfileSavedNext?: () => void; canClinical?: boolean;
}) {
  const { themeStyle } = useNativeTheme();
  const data = getClinicalData(records, name, initialProfile);
  const update = (change: (data: ClinicalData) => ClinicalData) => setRecords(current => ({ ...current, [name]: change(getClinicalData(current, name, initialProfile)) }));
  return <View style={themeStyle(s.section)}>
    {tab === 'ficha' && <ProfileForm key={`${name}-profile`} name={patientName} canClinical={canClinical} onContinue={canClinical ? onProfileSavedNext : undefined} data={onSaveProfile && initialProfile ? initialProfile : data.profile} onSave={async profile => { await onSaveProfile?.(profile); update(current => ({ ...current, profile })); }} />}
  </View>;
}

function ProfileForm({ name, data, onSave, canClinical, onContinue }: { name:string; data: Profile; onSave: (data: Profile) => Promise<void>; canClinical: boolean; onContinue?: () => void }) {
  const { themeStyle } = useNativeTheme();
  const [draft, setDraft] = useState(()=>({...data,...patientNames(name,data)})); const [message, setMessage] = useState('');
  const [additional,setAdditional]=useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false); const pending = useRef(false);
  const fields: [keyof Profile, string, string][] = [['firstName','Nombre *','Nombre o nombres'],['lastName','Apellido *','Apellido o apellidos'],['phone','Teléfono *','Número de contacto'],['document','CI / documento (opcional)','Cédula, DNI o pasaporte'],['email','Correo electrónico (opcional)','paciente@correo.com']];
  const extraFields: [keyof Profile,string,string][]=[['birth','Fecha de nacimiento (opcional)','AAAA-MM-DD'],['emergency','Contacto de emergencia o representante (opcional)','Nombre, parentesco y teléfono'],['reason','Motivo de consulta (opcional)','Describe el motivo de la visita']];
  const save = async () => {
    if (pending.current) return;
    const invalid=validatePatientBasics(draft.firstName,draft.lastName,draft.phone,draft.email);
    if(invalid){setMessage(invalid);setSaved(false);return;}
    if (draft.birth && (!validDate(draft.birth) || draft.birth > todayLocal())) { setMessage('Revisa la fecha de nacimiento.'); return; }
    if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) { setMessage('Revisa el correo electrónico.'); return; }
    pending.current = true; setBusy(true); setMessage('');setSaved(false);
    try { await onSave(draft); setMessage('Datos del paciente guardados.');setSaved(true); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudo guardar la ficha.'); }
    finally { pending.current = false; setBusy(false); }
  };
  const renderField=([key,label,placeholder]:[keyof Profile,string,string])=><Field inputType={key==='birth'?'date':'text'} maxDate={key==='birth'?todayLocal():undefined} grid={key!=='reason'} key={key} label={label} placeholder={placeholder} value={draft[key]??''} editable={!busy} keyboardType={key==='phone'?'phone-pad':key==='email'?'email-address':'default'} autoCapitalize={key==='email'?'none':'words'} autoComplete={key==='firstName'?'given-name':key==='lastName'?'family-name':key==='phone'?'tel':key==='email'?'email':undefined} maxLength={key==='firstName'||key==='lastName'?120:key==='phone'?40:key==='document'?80:key==='email'?254:undefined} onChangeText={value=>{setDraft(d=>({...d,[key]:value}));setMessage('');setSaved(false);}} multiline={key==='reason'}/>;
  return <><Heading title="Datos del paciente" description="" /><View style={themeStyle(s.grid)}>{fields.map(renderField)}</View>
    {data.firstName===undefined&&<Text style={themeStyle(s.muted)}>Revisa la separación del nombre y apellido en esta ficha existente.</Text>}
    <Pressable accessibilityRole="button" accessibilityState={{expanded:additional}} onPress={()=>setAdditional(value=>!value)} style={themeStyle(s.actions)}><Text style={themeStyle(s.muted)}>{additional?'Ocultar información adicional':'Información adicional (opcional)'}</Text></Pressable>
    {additional&&<View style={themeStyle(s.grid)}>{extraFields.filter(([key])=>canClinical||key!=='reason').map(renderField)}</View>}
    <Actions message={message} label={busy?'Guardando…':'Guardar ficha'} onSave={()=>void save()}/>{saved&&onContinue&&<View style={themeStyle(s.box)}><Text style={themeStyle(s.muted)}>Datos listos. Continúa con la atención de este paciente.</Text><Button label="Continuar atención" onPress={onContinue}/></View>}</>;

}

export function HistoryForm({ data, onSave }: { data: History; onSave: (data: History) => Promise<void> }) {
  const { themeStyle } = useNativeTheme();
  const [draft, setDraft] = useState(data); const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false); const pending = useRef(false);
  const fields: [Exclude<keyof History, 'reviewed'>, string, string][] = [['allergies', 'Alergias y reacciones', 'Medicamentos, látex u otras sustancias'], ['conditions', 'Enfermedades y condiciones actuales', 'Antecedentes relevantes para la atención'], ['medication', 'Medicamentos actuales', 'Nombre, dosis y frecuencia según lo informado'], ['surgery', 'Cirugías y hospitalizaciones', 'Procedimiento, fecha y observaciones'], ['dental', 'Antecedentes odontológicos', 'Tratamientos previos, molestias o complicaciones'], ['other', 'Otras observaciones', 'Información adicional aportada por el paciente']];
  const save = async () => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setMessage('');
    try { await onSave(draft); setMessage('Antecedentes guardados en Supabase.'); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'No se pudieron guardar los antecedentes.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <><Heading title="Antecedentes médicos y odontológicos" description="Vacío: sin registrar. “No refiere” requiere confirmación." /><View style={themeStyle([s.grid, busy && { pointerEvents: 'none', opacity: .65 }])}>{fields.map(([key, label, placeholder]) => <Field grid maxLength={4000} key={key} label={label} placeholder={placeholder} value={draft[key]} onChangeText={value => { setDraft(d => ({ ...d, [key]: value, reviewed: false })); setMessage(''); }} multiline />)}</View><Pressable accessibilityRole="checkbox" accessibilityLabel="Antecedentes revisados con el paciente" aria-checked={draft.reviewed} disabled={busy} accessibilityState={{ checked: draft.reviewed, disabled: busy }} onPress={() => { setDraft(d => ({ ...d, reviewed: !d.reviewed })); setMessage(''); }} style={themeStyle(s.check)}><Text style={themeStyle(s.checkMark)}>{draft.reviewed ? '✓' : '○'}</Text><Text style={themeStyle(s.text)}>Antecedentes revisados con el paciente</Text></Pressable><Actions message={message} label={busy ? 'Guardando…' : 'Guardar antecedentes'} onSave={() => void save()} /></>;
}

const emptyPlan = (dentist: string): TreatmentPlan => ({ id: id(), title: '', diagnosis: '', area: '', objective: '', start: todayLocal(), sessions: '', status: 'Planificado', dentist });
export const TREATMENT_STATUS = {
  Planificado: { color: appColor('#71717A', 'text'), tint: appColor('#F1F1F4', 'surface') },
  'En curso': { color: appColor('#6D5DFB', 'text'), tint: appColor('#EEECFF', 'surface') },
  Finalizado: { color: appColor('#15803D', 'text'), tint: appColor('#EDF8F0', 'surface') },
  Suspendido: { color: appColor('#B45309', 'text'), tint: appColor('#FFF7E6', 'surface') },
} as const;
const commonTreatments = ['Ortodoncia', 'Endodoncia', 'Limpieza dental'];
const treatmentOptions = [...commonTreatments, 'Otros'];

function TreatmentName({ value, onChange, disabled }: { value: string; onChange: (title: string) => void; disabled: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [custom, setCustom] = useState(() => !!value && !commonTreatments.includes(value));
  const [open, setOpen] = useState(false);
  const previousTitle = useRef(custom ? value : '');
  const selected = custom ? 'Otros' : value;
  const choose = (option: string) => {
    if (custom) previousTitle.current = value;
    setOpen(false);
    setCustom(option === 'Otros');
    onChange(option === 'Otros' ? previousTitle.current : option);
  };
  const label = 'Nombre del tratamiento';
  const placeholder = 'Selecciona un tratamiento';
  const accent = themeColor(appColor('#6D5DFB', 'text'));
  const arrow = <View pointerEvents="none" aria-hidden style={themeStyle(s.treatmentArrow)}>
    <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={accent} />
  </View>;
  return <View style={s.treatmentField}>
    <Text style={themeStyle([s.label, { lineHeight: 18 }])}>{label} *</Text>
    {Platform.OS === 'web' ? (
      <View style={{ justifyContent: 'center' }}>
        <select className="treatment-select" aria-label={label} required disabled={disabled} value={selected} onChange={event => choose(event.target.value)}
          style={{ color: appColor(selected ? '#18181B' : '#71717A'), backgroundColor: appColor('#FFFFFF','surface') }}>
          <option disabled value="">{placeholder}</option>
          {treatmentOptions.map(option => <option key={option} value={option}>{option}</option>)}
        </select>
        {arrow}
      </View>
    ) : <>
      <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityValue={{text:selected || placeholder}}
        accessibilityState={{expanded:open}} disabled={disabled} onPress={() => setOpen(!open)} style={themeStyle([s.treatmentToggle, open && {borderColor:accent}])}>
        <Text style={themeStyle([s.treatmentValue, !selected && s.muted])}>{selected || placeholder}</Text>{arrow}
      </Pressable>
      {open && <View style={themeStyle(s.treatmentMenu)}>{treatmentOptions.map(option =>
        <Pressable key={option} accessibilityRole="button" accessibilityState={{selected:selected === option}}
          disabled={disabled} onPress={() => choose(option)} style={themeStyle(({pressed}) => [s.treatmentOption, (pressed || selected === option) && s.treatmentSelected])}>
          <Text style={themeStyle([s.treatmentValue, selected === option && {color:accent,fontWeight:'600'}])}>{option}</Text>
          {selected === option && <Ionicons name="checkmark" size={18} color={accent} />}
        </Pressable>)}</View>}
    </>}
    {custom && <Field label="Especifica el tratamiento *" value={value} editable={!disabled} onChangeText={onChange} placeholder="Ej. Implante dental" />}
  </View>;
}

export function TreatmentPlanForm({ plan, dentist, onSave, onCancel,onSaved }: { plan?: TreatmentPlan; dentist: string; onSave: (plan: TreatmentPlan) => Promise<TreatmentPlan>; onCancel: () => void;onSaved?:(saved:TreatmentPlan)=>void }) {
  const { themeStyle } = useNativeTheme();
  const [draft, setDraft] = useState(() => plan ? { ...plan } : emptyPlan(dentist));
  const [error, setError] = useState('');
  const [busy,setBusy]=useState(false);const pending=useRef(false);
  const field = <K extends keyof TreatmentPlan>(key: K, value: TreatmentPlan[K]) => { setDraft(d => ({ ...d, [key]: value })); setError(''); };
  const save=async()=>{
    if(pending.current)return;
    const clean={ ...draft,title:draft.title.trim(),diagnosis:draft.diagnosis.trim(),dentist:draft.dentist.trim(),area:draft.area.trim(),objective:draft.objective.trim(),start:draft.start.trim(),sessions:draft.sessions.trim() };
    const validation=validateTreatment(clean);if(validation){setError(validation);return;}
    pending.current=true;setBusy(true);setError('');
    try {
      const saved=await onSave(clean);
      const matches=(['title','diagnosis','dentist','area','objective','start','status'] as const).every(key=>saved[key]===clean[key]) && Number(saved.sessions||0)===Number(clean.sessions||0);
      if(matches)onSaved?.(saved);
      else {setDraft({ ...clean,id:saved.id,requestKey:saved.requestKey,updatedAt:saved.updatedAt });setError('Se recuperó un plan ya guardado. Revisa tus cambios y vuelve a guardar para aplicarlos.');}
    }catch(failure){setError(failure instanceof Error?failure.message:'No se pudo guardar el tratamiento.');}
    finally{pending.current=false;setBusy(false);}
  };
  return <View style={themeStyle([s.box,busy&&{pointerEvents:'none',opacity:.65}])}><Text style={themeStyle(s.title)}>{draft.updatedAt ? 'Editar tratamiento' : 'Nuevo tratamiento'}</Text><View style={themeStyle(s.grid)}>
      <TreatmentName value={draft.title} disabled={busy} onChange={v => field('title', v)} />
      <Field grid label="Pieza o zona" value={draft.area} onChangeText={v => field('area', v)} placeholder="Piezas involucradas" />
      <Field label="Diagnóstico *" value={draft.diagnosis} onChangeText={v => field('diagnosis', v)} placeholder="Diagnóstico registrado por el odontólogo" multiline />
      <Field label="Objetivo y plan" value={draft.objective} onChangeText={v => field('objective', v)} placeholder="Objetivo, fases y procedimientos previstos" multiline />
      <Field grid label="Fecha de inicio *" value={draft.start} onChangeText={v => field('start', v)} inputType="date" placeholder="AAAA-MM-DD" />
      <Field grid label="Sesiones previstas (opcional)" value={draft.sessions} onChangeText={v => field('sessions', v)} keyboardType="number-pad" inputMode="numeric" placeholder="Ej. 6" />
      <Field grid label="Odontólogo responsable *" value={draft.dentist} onChangeText={v => field('dentist', v)} placeholder="Nombre del profesional" />
    </View><Text style={themeStyle(s.label)}>Estado del tratamiento</Text><Choices values={Object.keys(TREATMENT_STATUS)} selected={draft.status} onSelect={v => field('status', v as TreatmentPlan['status'])} /><Actions message={error} label={busy?'Guardando…':'Guardar tratamiento'} onCancel={busy?undefined:onCancel} onSave={()=>void save()} /></View>;
}
export function TreatmentSection({ plans, dentist, onSave, onRecord, onSchedule, visits, visitsStatus }: { plans: TreatmentPlan[]; dentist: string; onSave: (plan: TreatmentPlan) => Promise<TreatmentPlan>; onRecord: (id: string) => void; onSchedule?: (id: string) => void; visits: (id: string) => number; visitsStatus?: string }) {
  const { themeStyle } = useNativeTheme();
  const [editor, setEditor] = useState<{ plan?: TreatmentPlan } | null>(() => plans.length ? null : {});
  const [savedPlan, setSavedPlan] = useState<TreatmentPlan | null>(null);
  const [message, setMessage] = useState('');
  return <><Heading title="Planes de tratamiento" description="" action={editor ? undefined : 'Nuevo tratamiento'} onAction={() => { setEditor({}); setMessage('');setSavedPlan(null); }} />
    {editor && <TreatmentPlanForm key={editor.plan?.id ?? 'new'} plan={editor.plan} dentist={dentist} onCancel={() => setEditor(null)} onSave={onSave} onSaved={saved=>{setEditor(null);setSavedPlan(saved);setMessage('Tratamiento guardado. Ya puedes registrar sus sesiones.');}} />}
    {!!message && <View style={themeStyle(s.box)}><Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>{message}</Text>{savedPlan && <Button label="Registrar sesión de este tratamiento" onPress={() => onRecord(savedPlan.id)} />}</View>}
    {plans.length === 0 && !editor && <Empty text="Aún no hay planes de tratamiento. Crea uno para asociar sus atenciones." />}
    {plans.map(plan => <View key={plan.id} style={themeStyle(s.box)}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{plan.title}</Text><Text style={themeStyle([s.badge, { color: TREATMENT_STATUS[plan.status].color, backgroundColor: TREATMENT_STATUS[plan.status].tint }])}>{plan.status}</Text></View><Text style={themeStyle(s.text)}>Diagnóstico: {plan.diagnosis}</Text>{!!plan.area && <Text style={themeStyle(s.muted)}>Pieza o zona: {plan.area}</Text>}{!!plan.objective && <Text style={themeStyle(s.text)}>{plan.objective}</Text>}<Text style={themeStyle(s.muted)}>{plan.start} · {plan.dentist}</Text><Text style={themeStyle(s.muted)}>{visitsStatus ?? `${visits(plan.id)} atenciones registradas${plan.sessions ? ` · ${plan.sessions} sesiones previstas` : ''}`}</Text><View style={themeStyle(s.actions)}><Button label="Editar plan" secondary onPress={() => { setEditor({ plan }); setMessage(''); }} />{onSchedule && (plan.status === 'En curso' || plan.status === 'Planificado') && <Button label="Agendar cita" secondary onPress={() => onSchedule(plan.id)} />}<Button label="Registrar evolución" onPress={() => onRecord(plan.id)} /></View></View>)}
  </>;
}

function Heading({ title, description, action, onAction }: { title: string; description: string; action?: string; onAction?: () => void }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle(s.heading)}><View style={themeStyle({ flex: 1, minWidth: 180, gap: 6 })}><Text style={themeStyle(s.title)}>{title}</Text>{!!description && <Text style={themeStyle(s.muted)}>{description}</Text>}</View>{action && onAction && <Button label={action} onPress={onAction} />}</View>; }
function Button({ label, onPress, secondary }: { label: string; onPress: () => void; secondary?: boolean }) {
  const { themeStyle } = useNativeTheme(); return <Pressable accessibilityRole="button" onPress={onPress} style={themeStyle(({ pressed }) => [s.button, secondary && s.secondary, pressed && { opacity: 0.75 }])}><Text style={themeStyle([s.buttonText, secondary && s.secondaryText])}>{label}</Text></Pressable>; }
function Actions({ message, label, onSave, onCancel }: { message: string; label: string; onSave: () => void; onCancel?: () => void }) {
  const { themeStyle } = useNativeTheme(); return <>{!!message && <Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>{message}</Text>}<View style={themeStyle(s.actions)}>{onCancel && <Button label="Cancelar" secondary onPress={onCancel} />}<Button label={label} onPress={onSave} /></View></>; }
function Choices({ values, selected, onSelect }: { values: string[]; selected: string; onSelect: (v: string) => void }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle(s.choices)}>{values.map(v => <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: selected === v }} onPress={() => onSelect(v)} style={themeStyle([s.choice, selected === v && s.selected])}><Text style={themeStyle(s.text)}>{v}</Text></Pressable>)}</View>; }
function Empty({ text }: { text: string }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle(s.empty)}><Text style={themeStyle(s.muted)}>{text}</Text></View>; }

const s = StyleSheet.create({
  treatmentField: { flexBasis: 240, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 6 },
  treatmentToggle: { minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderWidth: 1, borderRadius: 12, borderColor: appColor('#E3DFF0', 'border'), backgroundColor: appColor('#FAF9FE', 'surface') },
  treatmentMenu: { borderWidth: 1, borderRadius: 12, borderColor: appColor('#E3DFF0', 'border'), backgroundColor: appColor('#FFFFFF', 'surface') },
  treatmentArrow: { position: 'absolute', right: 10, top: '50%', marginTop: -12, width: 24, height: 24, alignItems: 'center', justifyContent: 'center', borderRadius: 7, backgroundColor: appColor('#EEECFF', 'surface') },
  treatmentValue: { flex: 1, paddingRight: 24, fontFamily: 'Inter', fontSize: 13, lineHeight: 19, color: appColor('#18181B', 'text') },
  treatmentOption: { minHeight: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, margin: 3, borderRadius: 9 },
  treatmentSelected: { backgroundColor: appColor('#EEECFF', 'surface') },
  section: { gap: 20 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: appColor('#18181B', 'text') }, muted: { fontFamily: 'Inter', fontSize: 12, lineHeight: 19, color: appColor('#71717A', 'text') }, text: { fontFamily: 'Inter', fontSize: 12, lineHeight: 20, color: appColor('#52525B', 'text') }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text'), lineHeight: 17 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 }, check: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }, checkMark: { color: appColor('#6D5DFB', 'text'), fontSize: 22 },
  button: { minHeight: 40, borderRadius: 8, backgroundColor: appColor('#6D5DFB', 'surface'), paddingHorizontal: 14, justifyContent: 'center', alignItems: 'center' }, buttonText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#FFFFFF', 'text') }, secondary: { backgroundColor: appColor('#F3F2F8', 'surface') }, secondaryText: { color: appColor('#52525B', 'text') }, actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8 }, box: { borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 12, padding: 18, gap: 14 }, badge: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), backgroundColor: appColor('#EEECFF', 'surface'), paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }, overdue: { color: appColor('#BE3948', 'text'), backgroundColor: appColor('#FFF0F1', 'surface') }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { minHeight: 38, borderRadius: 8, backgroundColor: appColor('#F4F4F7', 'surface'), paddingHorizontal: 12, justifyContent: 'center' }, selected: { backgroundColor: appColor('#EEECFF', 'surface'), borderWidth: 1, borderColor: appColor('#9E93FC', 'border') }, empty: { padding: 24, borderRadius: 12, backgroundColor: appColor('#F8F9FC', 'surface') },
});
