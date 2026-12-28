import { useNativeTheme } from '@/components/native-theme';
import { appColor } from '@/components/app-colors';
import { useEffect, useRef, useState } from 'react';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';
import { ClinicalFileActions, ClinicalFilePicker, type ClinicalUpload } from './clinical-file-picker';
import type { TreatmentPlan } from './patient-clinical-sections';

const CATEGORIES = ['Radiografía', 'Fotografía', 'Consentimiento', 'Otro'] as const;
type Category = typeof CATEGORIES[number];
type Document = ClinicalUpload & { id: string; category: Category; date: string; planId: string; note: string };
export type PatientDocument = Document;
type Consent = { id: string; title: string; planId: string; decision: 'Pendiente' | 'Aceptado' | 'Rechazado'; date: string; signer: string; relationship: string; note: string; documentId: string };
type PatientFiles = { documents: Document[]; consents: Consent[] };
const empty = (): PatientFiles => ({ documents: [], consents: [] });
const id = () => `${Date.now()}-${Math.random()}`;
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });
const validDate = (value: string) => { const d = new Date(`${value}T12:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0,10) === value; };

export function usePatientDocumentation() {
  const [records, setRecords] = useState<Record<string, PatientFiles>>({});
  const urls = useRef(new Set<string>());
  useEffect(() => () => { if (typeof URL !== 'undefined') urls.current.forEach(url => URL.revokeObjectURL(url)); }, []);
  return {
    records,
    trackUploads: (uploads: ClinicalUpload[]) => uploads.forEach(file => urls.current.add(file.url)),
    discardUploads: (uploads: ClinicalUpload[]) => uploads.forEach(file => { if (urls.current.delete(file.url) && typeof URL !== 'undefined') URL.revokeObjectURL(file.url); }),
    addDocuments: (patient: string, uploads: ClinicalUpload[], category: Category, date: string, planId: string, note: string) => {
      const documents: Document[] = uploads.map(file => ({ ...file, id: id(), category, date, planId, note }));
      uploads.forEach(file => urls.current.add(file.url));
      setRecords(current => ({ ...current, [patient]: { ...(current[patient] ?? empty()), documents: [...documents, ...(current[patient]?.documents ?? [])] } }));
      return documents;
    },
    saveConsent: (patient: string, consent: Consent) => setRecords(current => { const data = current[patient] ?? empty(); return { ...current, [patient]: { ...data, consents: data.consents.some(item => item.id === consent.id) ? data.consents.map(item => item.id === consent.id ? consent : item) : [consent, ...data.consents] } }; }),
  };
}
type Store = ReturnType<typeof usePatientDocumentation>;

export function PatientDocumentation({ name, plans, tab, store }: { name: string; plans: TreatmentPlan[]; tab: 'documentos' | 'consentimientos'; store: Store }) {
  const data = store.records[name] ?? empty();
  return tab === 'documentos' ? <DocumentSection key={`${name}-documents`} documents={data.documents} plans={plans} onFiles={(files, category, date, planId, note) => store.addDocuments(name, files, category, date, planId, note)} /> : <ConsentSection key={`${name}-consents`} data={data} plans={plans} onSave={consent => store.saveConsent(name, consent)} onFiles={files => store.addDocuments(name, files, 'Consentimiento', today(), '', '')} />;
}

function DocumentSection({ documents, plans, onFiles }: { documents: Document[]; plans: TreatmentPlan[]; onFiles: (files: ClinicalUpload[], category: Category, date: string, planId: string, note: string) => void }) {
  const { themeStyle } = useNativeTheme();
  const [category, setCategory] = useState<Category>('Radiografía'); const [filter, setFilter] = useState('Todos');
  const [planId, setPlanId] = useState(''); const [note, setNote] = useState('');
  const shown = filter === 'Todos' ? documents : documents.filter(doc => doc.category === filter);
  return <View style={themeStyle(s.section)}><Heading title="Documentos clínicos" description="JPG, PNG, WEBP o PDF · Máximo 20 MB." />
    <View style={themeStyle(s.box)}><Text style={themeStyle(s.title)}>Adjuntar al expediente</Text><Text style={themeStyle(s.label)}>Categoría</Text><Choices values={[...CATEGORIES]} selected={category} onSelect={value => setCategory(value as Category)} /><PlanChoice plans={plans} selected={planId} onSelect={setPlanId} /><Field label="Descripción (opcional)" value={note} onChangeText={setNote} placeholder="Ej. radiografía panorámica inicial" /><ClinicalFilePicker onFiles={files => { onFiles(files, category, today(), planId, note.trim()); setNote(''); }} /></View>
    <Choices values={['Todos', ...CATEGORIES]} selected={filter} onSelect={setFilter} />
    <Text style={themeStyle(s.muted)}>{shown.length} archivos en esta vista</Text>
    {shown.length === 0 && <Empty text="No hay archivos en esta categoría. Adjunta el primero para consultarlo aquí." />}
    {shown.map(doc => <View key={doc.id} style={themeStyle(s.box)}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{doc.name}</Text><Text style={themeStyle(s.badge)}>{doc.category}</Text></View>{doc.mime.startsWith('image/') && <Image source={{ uri: doc.url }} contentFit="contain" style={themeStyle(s.preview)} accessibilityLabel={doc.note || doc.name} />}<Text style={themeStyle(s.muted)}>{doc.date} · {doc.size >= 1024 * 1024 ? `${(doc.size / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(doc.size / 1024))} KB`}</Text>{!!doc.planId && <Text style={themeStyle(s.muted)}>Tratamiento: {plans.find(plan => plan.id === doc.planId)?.title ?? 'Tratamiento asociado'}</Text>}{!!doc.note && <Text style={themeStyle(s.text)}>{doc.note}</Text>}<ClinicalFileActions url={doc.url} name={doc.name} /></View>)}
  </View>;
}

function ConsentSection({ data, plans, onSave, onFiles }: { data: PatientFiles; plans: TreatmentPlan[]; onSave: (consent: Consent) => void; onFiles: (files: ClinicalUpload[]) => Document[] }) {
  const { themeStyle } = useNativeTheme();
  const [draft, setDraft] = useState<Consent | null>(null); const [error, setError] = useState('');
  const update = (key: keyof Consent, value: string) => { setDraft(current => current ? { ...current, [key]: value } : null); setError(''); };
  const consentDocuments = data.documents.filter(doc => doc.category === 'Consentimiento');
  return <View style={themeStyle(s.section)}><Heading title="Consentimientos" description="Decisión y documento firmado." action="Registrar consentimiento" onAction={() => { setDraft({ id: id(), title: '', planId: '', decision: 'Pendiente', date: today(), signer: '', relationship: 'Paciente', note: '', documentId: '' }); setError(''); }} />
    {draft && <View style={themeStyle(s.box)}><Field label="Procedimiento o alcance *" value={draft.title} onChangeText={value => update('title', value)} placeholder="Ej. consentimiento para tratamiento de ortodoncia" /><PlanChoice plans={plans} selected={draft.planId} onSelect={value => update('planId', value)} /><Text style={themeStyle(s.label)}>Decisión registrada</Text><Choices values={['Pendiente', 'Aceptado', 'Rechazado']} selected={draft.decision} onSelect={value => update('decision', value)} /><View style={themeStyle(s.grid)}><Field grid label="Fecha *" value={draft.date} onChangeText={value => update('date', value)} inputType="date" placeholder="AAAA-MM-DD" /><Field grid label="Paciente o representante" value={draft.signer} onChangeText={value => update('signer', value)} placeholder="Nombre completo de quien expresa la decisión" /></View><Text style={themeStyle(s.label)}>En calidad de</Text><Choices values={['Paciente', 'Representante legal']} selected={draft.relationship} onSelect={value => update('relationship', value)} /><Field label="Observaciones de la conversación" value={draft.note} onChangeText={value => update('note', value)} placeholder="Alcance, alternativas y observaciones documentadas por el profesional" multiline /><Text style={themeStyle(s.label)}>Documento adjunto (opcional)</Text><View style={themeStyle(s.choices)}><Choice label="Sin adjunto" selected={!draft.documentId} onPress={() => update('documentId', '')} />{consentDocuments.map(doc => <Choice key={doc.id} label={doc.name} selected={draft.documentId === doc.id} onPress={() => update('documentId', doc.id)} />)}</View><ClinicalFilePicker multiple={false} label="Adjuntar consentimiento" onFiles={files => { const docs = onFiles(files); if (docs[0]) update('documentId', docs[0].id); }} /><Text style={themeStyle(s.caption)}>Este registro documenta la decisión; la aplicación no captura firmas electrónicas.</Text>{!!error && <Text accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}<View style={themeStyle(s.actions)}><Button label="Cancelar" secondary onPress={() => { setDraft(null); setError(''); }} /><Button label="Guardar consentimiento" onPress={() => { if (!draft.title.trim() || !validDate(draft.date)) { setError('Completa el alcance y una fecha válida.'); return; } if (draft.decision !== 'Pendiente' && !draft.signer.trim()) { setError('Indica el nombre del paciente o representante que expresó la decisión.'); return; } onSave(draft); setDraft(null); setError(''); }} /></View></View>}
    {data.consents.length === 0 && !draft && <Empty text="Aún no hay consentimientos registrados para este paciente." />}
    {data.consents.map(consent => { const doc = data.documents.find(item => item.id === consent.documentId); return <View key={consent.id} style={themeStyle(s.box)}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{consent.title}</Text><Text style={themeStyle(s.badge)}>{consent.decision}</Text></View><Text style={themeStyle(s.muted)}>{consent.date}{consent.signer ? ` · ${consent.signer} (${consent.relationship})` : ''}</Text>{!!consent.planId && <Text style={themeStyle(s.muted)}>Tratamiento: {plans.find(plan => plan.id === consent.planId)?.title ?? 'Tratamiento asociado'}</Text>}{!!consent.note && <Text style={themeStyle(s.text)}>{consent.note}</Text>}{doc ? <><Text style={themeStyle(s.muted)}>Adjunto: {doc.name}</Text><ClinicalFileActions url={doc.url} name={doc.name} /></> : <Text style={themeStyle(s.caption)}>Sin documento adjunto</Text>}<View style={themeStyle(s.actions)}><Button label="Editar registro" secondary onPress={() => { setDraft({ ...consent }); setError(''); }} /></View></View>; })}
  </View>;
}

function PlanChoice({ plans, selected, onSelect }: { plans: TreatmentPlan[]; selected: string; onSelect: (id: string) => void }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle({ gap: 8 })}><Text style={themeStyle(s.label)}>Tratamiento asociado</Text><View style={themeStyle(s.choices)}><Choice label="General" selected={!selected} onPress={() => onSelect('')} />{plans.map(plan => <Choice key={plan.id} label={plan.title} selected={selected === plan.id} onPress={() => onSelect(plan.id)} />)}</View></View>; }
function Heading({ title, description, action, onAction }: { title: string; description: string; action?: string; onAction?: () => void }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle(s.heading)}><View style={themeStyle({ flex: 1, minWidth: 180, gap: 6 })}><Text style={themeStyle(s.title)}>{title}</Text>{!!description && <Text style={themeStyle(s.muted)}>{description}</Text>}</View>{action && onAction && <Button label={action} onPress={onAction} />}</View>; }
function Choices({ values, selected, onSelect }: { values: string[]; selected: string; onSelect: (value: string) => void }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle(s.choices)}>{values.map(value => <Choice key={value} label={value} selected={selected === value} onPress={() => onSelect(value)} />)}</View>; }
function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { themeStyle } = useNativeTheme(); return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={themeStyle([s.choice, selected && s.selected])}><Text style={themeStyle([s.text, selected && { color: appColor('#6D5DFB', 'text') }])}>{label}</Text></Pressable>; }
function Button({ label, onPress, secondary }: { label: string; onPress: () => void; secondary?: boolean }) {
  const { themeStyle } = useNativeTheme(); return <Pressable accessibilityRole="button" onPress={onPress} style={themeStyle(({ pressed }) => [s.button, secondary && s.secondary, pressed && { opacity: 0.75 }])}><Text style={themeStyle([s.buttonText, secondary && { color: appColor('#52525B', 'text') }])}>{label}</Text></Pressable>; }
function Empty({ text }: { text: string }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle(s.empty)}><Text style={themeStyle(s.muted)}>{text}</Text></View>; }
const s = StyleSheet.create({
  section: { gap: 20 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: appColor('#18181B', 'text') }, muted: { fontFamily: 'Inter', fontSize: 12, lineHeight: 19, color: appColor('#71717A', 'text') }, text: { fontFamily: 'Inter', fontSize: 12, lineHeight: 20, color: appColor('#52525B', 'text') }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text'), lineHeight: 17 }, caption: { fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text'), lineHeight: 17 },
  box: { padding: 18, borderRadius: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), gap: 14 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { minHeight: 38, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center', backgroundColor: appColor('#F4F4F7', 'surface'), maxWidth: '100%' }, selected: { backgroundColor: appColor('#EEECFF', 'surface'), borderWidth: 1, borderColor: appColor('#B7ACFC', 'border') }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 }, preview: { width: '100%', height: 180, borderRadius: 8, backgroundColor: appColor('#F8F9FC', 'surface') }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }, button: { minHeight: 40, paddingHorizontal: 14, borderRadius: 8, justifyContent: 'center', alignItems: 'center', backgroundColor: appColor('#6D5DFB', 'surface') }, secondary: { backgroundColor: appColor('#F3F2F8', 'surface') }, buttonText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#FFFFFF', 'text'), fontWeight: '500' }, badge: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), backgroundColor: appColor('#EEECFF', 'surface'), paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }, error: { fontFamily: 'Inter', fontSize: 12, color: appColor('#BE3948', 'text') }, empty: { padding: 24, borderRadius: 12, backgroundColor: appColor('#F8F9FC', 'surface') },
});
