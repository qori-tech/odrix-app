import { useNativeTheme } from '@/components/native-theme';
import { appColor } from '@/components/app-colors';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';

import { DENTAL_CONDITIONS, validateFinding, type DentalFinding, type FindingDraft, type FindingState } from '@/lib/dental-finding-model';
export type { DentalFinding } from '@/lib/dental-finding-model';
const STATES: Record<FindingState, { color: string; tint: string }> = { Hallazgo: { color: appColor('#BE3948', 'text'), tint: appColor('#FFF0F1', 'surface') }, Pendiente: { color: appColor('#B45309', 'text'), tint: appColor('#FFF7E6', 'surface') }, Realizado: { color: appColor('#4B3BDB', 'text'), tint: appColor('#EEECFF', 'surface') } };
const CONDITIONS = DENTAL_CONDITIONS;
// FDI two-digit notation, shown facing the patient.
const PERMANENT = [[18,17,16,15,14,13,12,11,21,22,23,24,25,26,27,28], [48,47,46,45,44,43,42,41,31,32,33,34,35,36,37,38]];
const PRIMARY = [[55,54,53,52,51,61,62,63,64,65], [85,84,83,82,81,71,72,73,74,75]];
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });
const requestKey = () => `dental-${Date.now()}-${Math.random().toString(36).slice(2)}`;

export function PatientOdontogram({ findings, onAdd }: { findings: DentalFinding[]; onAdd: (draft: FindingDraft) => Promise<DentalFinding> }) {
  const { themeStyle } = useNativeTheme();
  const [dentition, setDentition] = useState<'Permanente' | 'Temporal'>('Permanente');
  const [selected, setSelected] = useState<number | null>(null);
  const [condition, setCondition] = useState(CONDITIONS[0]);
  const [status, setStatus] = useState<FindingState>('Hallazgo');
  const [surfaces, setSurfaces] = useState<string[]>(['Pieza completa']);
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(today);
  const [error, setError] = useState('');
  const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const pending = useRef(false); const [key,setKey] = useState(requestKey);
  const rows = dentition === 'Permanente' ? PERMANENT : PRIMARY;
  const wholeTooth = condition === 'Pieza ausente' || condition === 'Extracción';
  const upper = selected !== null && [1,2,5,6].includes(Math.floor(selected / 10));
  const anterior = selected !== null && selected % 10 <= 3;
  const surfaceOptions = ['Pieza completa', 'Mesial', 'Distal', 'Vestibular', upper ? 'Palatina' : 'Lingual', anterior ? 'Incisal' : 'Oclusal'];
  const shown = selected ? findings.filter(f => f.tooth === selected) : findings;
  const selectTooth = (tooth: number) => { setSelected(tooth); setSurfaces(['Pieza completa']); setError(''); };
  const toggleSurface = (surface: string) => {
    if (surface === 'Pieza completa') { setSurfaces([surface]); return; }
    setSurfaces(current => current.includes(surface) ? current.filter(s => s !== surface) : [...current.filter(s => s !== 'Pieza completa'), surface]);
  };
  const save = async () => {
    if (pending.current) return;
    const draft: FindingDraft = { requestKey: key, tooth: selected ?? 0, surfaces: wholeTooth ? ['Pieza completa'] : surfaces, condition, status, notes: notes.trim(), date };
    const validation = validateFinding(draft); if (validation) { setError(validation); return; }
    pending.current = true; setBusy(true); setError(''); setMessage('');
    try {
      const saved = await onAdd(draft); setKey(requestKey());
      if (saved.tooth === draft.tooth && saved.condition === draft.condition && saved.status === draft.status && saved.date === draft.date && saved.notes === draft.notes && JSON.stringify(saved.surfaces) === JSON.stringify(draft.surfaces)) {
        setNotes(''); setMessage('Registro dental guardado en Supabase.');
      } else setMessage('El reintento recuperó un registro ya guardado. Revisa los datos antes de añadir otro.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo guardar el registro.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <View style={themeStyle([s.section,busy && { pointerEvents: 'none',opacity: .65 }])}>
    <View style={themeStyle(s.heading)}><View style={themeStyle({ gap: 6 })}><Text style={themeStyle(s.title)}>Odontograma</Text><Text style={themeStyle(s.muted)}>Selecciona una pieza para registrar y consultar sus hallazgos.</Text></View><View style={themeStyle(s.choices)}>{(['Permanente', 'Temporal'] as const).map(value => <Chip key={value} label={value} selected={dentition === value} onPress={() => { setDentition(value); setSelected(null); setError(''); }} />)}</View></View>
    <View style={themeStyle(s.chart)}>
      <View style={themeStyle(s.heading)}><Text style={themeStyle(s.caption)}>Derecha del paciente</Text><Text style={themeStyle(s.caption)}>Izquierda del paciente</Text></View>
      <ScrollView horizontal contentContainerStyle={themeStyle({ flexGrow: 1 })} showsHorizontalScrollIndicator>
        <View style={themeStyle({ flex: 1, minWidth: rows[0].length * 42 })}>
          {rows.map((row, arch) => <View key={arch} style={themeStyle(s.arch)}><Text style={themeStyle(s.archLabel)}>{arch === 0 ? 'ARCADA SUPERIOR' : 'ARCADA INFERIOR'}</Text><View style={themeStyle(s.teeth)}>{row.map((tooth, index) => {
            const records = findings.filter(f => f.tooth === tooth);
            const mark = records[0]; const tint = mark ? STATES[mark.status] : undefined;
            return <View key={tooth} style={themeStyle([s.toothCell, index === row.length / 2 && s.midline])}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Pieza ${tooth}, ${records.length} registros`} accessibilityState={{ selected: selected === tooth }} onPress={() => selectTooth(tooth)} style={themeStyle(({ pressed }) => [s.toothButton, selected === tooth && s.toothSelected, pressed && { opacity: 0.7 }])}>
                <Text style={themeStyle([s.toothNumber, selected === tooth && { color: appColor('#6D5DFB', 'text') }])}>{tooth}</Text>
                <View style={themeStyle([s.toothShape, { borderColor: tint?.color ?? appColor('#C4C4CE', 'border'), backgroundColor: tint?.tint ?? appColor('#FFFFFF', 'surface') }])}><View style={themeStyle(s.toothCenter)} />{mark?.condition === 'Pieza ausente' && <Text style={themeStyle(s.absent)}>×</Text>}</View>
                <Text style={themeStyle([s.toothCount, tint && { color: tint.color }])}>{records.length ? records.length : '·'}</Text>
              </Pressable>
            </View>;
          })}</View></View>)}
        </View>
      </ScrollView>
      <View style={themeStyle(s.choices)}>{Object.entries(STATES).map(([label, tone]) => <View key={label} style={themeStyle(s.legend)}><View style={themeStyle([s.dot, { backgroundColor: tone.color }])} /><Text style={themeStyle(s.caption)}>{label}</Text></View>)}<Text style={themeStyle(s.caption)}>Sin marca: sin información registrada</Text></View>
      <Text style={themeStyle(s.caption)}>Numeración FDI · El color muestra el registro más reciente de cada pieza.</Text>
    </View>
    {selected !== null && <View style={themeStyle(s.box)}>
      <View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>Pieza {selected} · Nuevo registro</Text><Text style={themeStyle(s.badge)}>{shown.length} registros</Text></View>
      <Text style={themeStyle(s.label)}>Hallazgo o procedimiento</Text><View style={themeStyle(s.choices)}>{CONDITIONS.map(value => <Chip key={value} label={value} selected={condition === value} onPress={() => setCondition(value)} />)}</View>
      <Text style={themeStyle(s.label)}>Superficies</Text><View style={themeStyle(s.choices)}>{(wholeTooth ? ['Pieza completa'] : surfaceOptions).map(value => <Chip key={value} label={value} selected={wholeTooth || surfaces.includes(value)} onPress={() => toggleSurface(value)} />)}</View>
      <Text style={themeStyle(s.label)}>Estado del registro</Text><View style={themeStyle(s.choices)}>{(Object.keys(STATES) as FindingState[]).map(value => <Chip key={value} label={value} selected={status === value} onPress={() => setStatus(value)} />)}</View>
      <Field label="Fecha del registro *" value={date} onChangeText={setDate} inputType="date" placeholder="AAAA-MM-DD" />
      <Field label="Observaciones" value={notes} onChangeText={setNotes} maxLength={4000} placeholder="Detalles registrados por el odontólogo" multiline />
      {!!error && <Text accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}
      {!!message && <Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>{message}</Text>}
      <View style={themeStyle(s.actions)}><Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ busy,disabled: busy }} onPress={() => void save()} style={themeStyle(s.primary)}><Text style={themeStyle(s.primaryText)}>{busy ? 'Guardando…' : 'Guardar registro dental'}</Text></Pressable></View>
    </View>}
    <View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{selected ? `Registros de la pieza ${selected}` : 'Todos los registros dentales'}</Text>{selected !== null && <Pressable accessibilityRole="button" onPress={() => setSelected(null)} style={themeStyle(s.link)}><Text style={themeStyle(s.linkText)}>Ver todas las piezas</Text></Pressable>}</View>
    {shown.length === 0 && <View style={themeStyle(s.empty)}><Text style={themeStyle(s.muted)}>{selected ? 'Esta pieza aún no tiene registros.' : 'Aún no hay registros. Selecciona una pieza en el mapa para comenzar.'}</Text></View>}
    {shown.map(finding => <View key={finding.id} style={themeStyle(s.box)}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>Pieza {finding.tooth} · {finding.condition}</Text><Text style={themeStyle([s.badge, { color: STATES[finding.status].color, backgroundColor: STATES[finding.status].tint }])}>{finding.status}</Text></View><Text style={themeStyle(s.muted)}>{finding.surfaces.join(', ')} · {finding.date}</Text>{!!finding.notes && <Text style={themeStyle(s.muted)}>{finding.notes}</Text>}<Text style={themeStyle(s.caption)}>Registrado por: {finding.dentist}</Text></View>)}
  </View>;
}

function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { themeStyle } = useNativeTheme(); return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={themeStyle([s.chip, selected && s.chipSelected])}><Text style={themeStyle([s.chipText, selected && { color: appColor('#6D5DFB', 'text'), fontWeight: '600' }])}>{label}</Text></Pressable>; }
const s = StyleSheet.create({
  section: { gap: 20 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { fontFamily: 'Inter', fontSize: 14, color: appColor('#18181B', 'text'), fontWeight: '600' }, muted: { fontFamily: 'Inter', fontSize: 12, lineHeight: 20, color: appColor('#71717A', 'text') }, caption: { fontFamily: 'Inter', fontSize: 10, lineHeight: 16, color: appColor('#71717A', 'text') }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') },
  chart: { backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 14, padding: 16, gap: 16 }, arch: { gap: 10, paddingVertical: 12 }, archLabel: { fontFamily: 'Inter', fontSize: 9, letterSpacing: 1.5, color: appColor('#71717A', 'text'), textAlign: 'center' }, teeth: { flexDirection: 'row' }, toothCell: { flex: 1 }, midline: { borderLeftWidth: 1, borderLeftColor: appColor('#D4D4D8', 'border') }, toothButton: { minHeight: 90, alignItems: 'center', justifyContent: 'center', borderRadius: 8, gap: 7, marginHorizontal: 1 }, toothSelected: { backgroundColor: appColor('#E5E0FF', 'surface') }, toothNumber: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', color: appColor('#52525B', 'text') }, toothShape: { width: 28, height: 34, borderWidth: 2, borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, toothCenter: { width: 12, height: 16, borderWidth: 1, borderColor: appColor('#C4C4CE', 'border'), borderRadius: 4 }, toothCount: { fontFamily: 'Inter', fontSize: 10, color: appColor('#A1A1AA', 'text') }, absent: { position: 'absolute', fontSize: 30, lineHeight: 32, color: appColor('#71717A', 'text') },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { minHeight: 38, borderRadius: 8, paddingHorizontal: 12, backgroundColor: appColor('#F0F0F5', 'surface'), justifyContent: 'center' }, chipSelected: { backgroundColor: appColor('#EEECFF', 'surface'), borderWidth: 1, borderColor: appColor('#B7ACFC', 'border') }, chipText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#52525B', 'text') }, legend: { flexDirection: 'row', alignItems: 'center', gap: 5, marginRight: 6 }, dot: { width: 7, height: 7, borderRadius: 4 }, box: { padding: 18, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 12, gap: 14 }, badge: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), backgroundColor: appColor('#EEECFF', 'surface'), paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }, error: { fontFamily: 'Inter', fontSize: 12, color: appColor('#BE3948', 'text') }, actions: { alignItems: 'flex-end' }, primary: { minHeight: 40, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 8, backgroundColor: appColor('#6D5DFB', 'surface') }, primaryText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#FFFFFF', 'text') }, link: { minHeight: 38, justifyContent: 'center' }, linkText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#6D5DFB', 'text') }, empty: { backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 12, padding: 20 },
});
