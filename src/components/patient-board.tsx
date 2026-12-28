import { PatientSummaryButton } from './patient-summary';
import { useNativeTheme } from '@/components/native-theme';
import { MobilePatientDirectory } from './mobile-patient-directory';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppTopBar } from './app-topbar';
import { PageHeader } from './dashboard-header';
import { PatientRecord } from './patient-record';
import { NewPatientModal } from './new-patient-modal';
import { PatientList } from './patient-list';
import type { ClinicalTab, Profile } from './patient-clinical-sections';
import { useClinicStore } from './clinic-store';

export const PATIENT_STAGES = {
  pendiente: { label: 'Pendientes', note: 'Por confirmar y coordinar', color: appColor('#B45309', 'text'), tint: appColor('#FFF7E6', 'surface'), icon: 'time-outline' },
  tratamiento: { label: 'En tratamiento', note: 'Atención y seguimiento', color: appColor('#6D5DFB', 'text'), tint: appColor('#EEECFF', 'surface'), icon: 'medkit-outline' },
  concluido: { label: 'Concluidos', note: 'Tratamientos finalizados', color: appColor('#15803D', 'text'), tint: appColor('#EDF8F0', 'surface'), icon: 'checkmark-done-outline' },
} as const;
type Stage = keyof typeof PATIENT_STAGES;
export type BoardPatient = { id?: string; updatedAt?: string; requestKey?: string; assignedUserId?: string; name: string; initials: string; treatment: string; lastVisit: string; nextVisit: string; dentist: string; dentistInitials: string; status: Stage; profile?: Profile };
const stages = Object.keys(PATIENT_STAGES) as Stage[];

export function PatientBoard() {
  const { themeStyle, themeColor } = useNativeTheme();
  const { patients, profile, patientsLoading, patientsError, reloadPatients, patientAgendaLoading, patientAgendaError, reloadPatientAgenda, canManagePatients, canClinical, createPatient, changePatientStage, savingPatientIds } = useClinicStore();
  const [query, setQuery] = useState('');
  const [mine, setMine] = useState(false);
  const [view,setView]=useState<'board'|'list'>('board');
  const [selectedName, setSelectedName] = useState<string | null>(null);
  const [recordTab, setRecordTab] = useState<ClinicalTab>('ficha');
  const [creating, setCreating] = useState(false);
  const [createdName, setCreatedName] = useState('');
  const selected = patients.find(p => p.id === selectedName);
  const results = patients.filter(p => (!mine || p.assignedUserId === profile.memberId) && `${p.name} ${p.treatment} ${p.dentist}`.toLocaleLowerCase('es').includes(query.trim().toLocaleLowerCase('es')));
  const move = (patient: BoardPatient, status: Stage) => { if (!savingPatientIds.includes(patient.id ?? '')) void changePatientStage(patient, status); };
  if (Platform.OS !== 'web') return <>
    <MobilePatientDirectory patients={results} total={patients.length} header={<PageHeader title="Pacientes" />} query={query} onQuery={setQuery} mine={mine} onMine={setMine} loading={patientsLoading} error={patientsError} agendaError={patientAgendaError} notice={createdName} canManage={canManagePatients} canClinical={canClinical} savingIds={savingPatientIds} onRefresh={() => void reloadPatients()} onRefreshAgenda={() => void reloadPatientAgenda()} onCreate={() => { setCreatedName(''); setCreating(true); }} onOpen={(patient, tab) => { setRecordTab(tab); setSelectedName(patient.id ?? null); }} onMove={move} onDismissNotice={() => setCreatedName('')} />
    <PatientRecord patient={selected} tab={recordTab} onTabChange={setRecordTab} onClose={() => setSelectedName(null)} onStageChange={stage => { if (selected) move(selected, stage); }} />
    {creating && <NewPatientModal patients={patients} onClose={() => setCreating(false)} onCreate={async patient => { const saved = await createPatient(patient);setQuery('');setMine(false);setCreating(false);setCreatedName(saved.name);setRecordTab('ficha');setSelectedName(saved.id ?? null); }} />}
  </>;
  return (
    <ScrollView accessibilityLabel="Página de pacientes" style={themeStyle({ flex: 1 })} contentContainerStyle={themeStyle(s.page)} keyboardShouldPersistTaps="handled">
      <PageHeader title="Pacientes" action={canManagePatients ? <AppTopBar actionOnly disabled={patientsLoading || !!patientsError} actionLabel="Nuevo paciente" actionIcon="person-add-outline" onAction={() => { setCreatedName(''); setCreating(true); }} /> : undefined} />
      {!canManagePatients && <Text style={themeStyle(s.muted)}>Tu rol no tiene acceso a pacientes.</Text>}
      {patientsLoading && <Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>Cargando pacientes…</Text>}
      {!!patientsError && <View style={themeStyle({ gap: 8 })}><Text accessibilityRole="alert" style={themeStyle([s.muted, { color: appColor('#BE123C') }])}>{patientsError}</Text><Pressable accessibilityRole="button" disabled={patientsLoading} onPress={reloadPatients}><Text style={themeStyle(s.advanceText)}>Actualizar pacientes</Text></Pressable></View>}
      {!!patientAgendaError && <View style={themeStyle({ gap: 8 })}><Text accessibilityRole="alert" style={themeStyle(s.muted)}>{patientAgendaError}</Text><Pressable accessibilityRole="button" disabled={patientAgendaLoading} onPress={() => void reloadPatientAgenda()}><Text style={themeStyle(s.advanceText)}>Actualizar próximas citas</Text></Pressable></View>}
      {!!createdName && <View style={themeStyle({ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: appColor('#EDF8F0', 'surface'), borderWidth: 1, borderColor: appColor('#BBE7C8', 'border'), padding: 12, borderRadius: 10 })}><Ionicons name="checkmark-circle" size={19} color={themeColor(appColor('#15803D', 'text'))} /><Text accessibilityLiveRegion="polite" style={themeStyle({ flex: 1, fontFamily: 'Inter', fontSize: 12, color: appColor('#15803D', 'text') })}>{createdName} se añadió a Pendientes.</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar confirmación" onPress={() => setCreatedName('')}><Ionicons name="close" size={18} color={themeColor(appColor('#15803D', 'text'))} /></Pressable></View>}
      <View style={themeStyle(s.controls)}>
        <View style={themeStyle(s.segment)}>
          {[false, true].map(value => <Pressable accessibilityRole="button" accessibilityState={{ selected: mine === value }} key={String(value)} onPress={() => setMine(value)} style={themeStyle([s.segmentButton, mine === value && s.segmentActive])}><Text style={themeStyle([s.muted, mine === value && s.activeText])}>{value ? 'Mis pacientes' : 'Todos los pacientes'}</Text></Pressable>)}
        </View>
        <View style={themeStyle(s.search)}><Ionicons name="search-outline" color={themeColor(appColor('#71717A', 'text'))} size={17} /><TextInput accessibilityLabel="Buscar paciente, tratamiento u odontólogo" placeholder="Buscar paciente, tratamiento u odontólogo" placeholderTextColor={themeColor(appColor('#71717A', 'text'))} value={query} onChangeText={setQuery} style={themeStyle(s.input)} />{query !== '' && <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" onPress={() => setQuery('')}><Ionicons name="close" color={themeColor(appColor('#71717A', 'text'))} size={18} /></Pressable>}</View>
      </View>
      <View style={themeStyle(s.viewBar)}><Text style={themeStyle(s.caption)}>{results.length===patients.length?patients.length:`${results.length} de ${patients.length}`} {patients.length===1?'paciente':'pacientes'}</Text><View accessibilityRole="tablist" accessibilityLabel="Vista de pacientes" style={themeStyle(s.segment)}>{([{key:'board',label:'Tablero',icon:'grid-outline'},{key:'list',label:'Lista',icon:'list-outline'}] as const).map(item=><Pressable key={item.key} accessibilityRole="tab" accessibilityState={{selected:view===item.key}} aria-selected={view===item.key} onPress={()=>setView(item.key)} style={themeStyle([s.viewButton,view===item.key&&s.segmentActive])}><Ionicons name={item.icon} size={16} color={themeColor(view===item.key?appColor('#6D5DFB','text'):appColor('#71717A','text'))}/><Text style={themeStyle([s.muted,view===item.key&&s.activeText])}>{item.label}</Text></Pressable>)}</View></View>
      {view==='list'?<PatientList patients={results} stageStyles={PATIENT_STAGES} canClinical={canClinical} savingIds={savingPatientIds} onOpen={(patient,tab)=>{setRecordTab(tab);setSelectedName(patient.id??null);}}/>:<ScrollView horizontal style={themeStyle({ flexGrow: 0 })} contentContainerStyle={themeStyle(s.board)} showsHorizontalScrollIndicator>
        {stages.map(stage => {
          const status = PATIENT_STAGES[stage];
          const group = results.filter(p => p.status === stage);
          return (
            <View key={stage} style={themeStyle([s.column, { backgroundColor: stage === 'concluido' ? appColor('#F0F7F2', 'surface') : appColor('#F0F0F6', 'surface') }])}>
              <View style={themeStyle(s.columnHeader)}><View style={themeStyle(s.inline)}><View style={themeStyle([s.dot, { backgroundColor: status.color }])} /><Text style={themeStyle(s.columnTitle)}>{status.label}</Text><View style={themeStyle(s.count)}><Text style={themeStyle(s.countText)}>{group.length}</Text></View></View><Ionicons name={status.icon} size={17} color={themeColor(status.color)} /></View>
              <Text style={themeStyle(s.columnNote)}>{status.note}</Text>
              <View style={themeStyle({ gap: 12, paddingBottom: 4 })}>
              {group.map(patient => (
                <View key={patient.id} style={themeStyle([s.card, savingPatientIds.includes(patient.id ?? '') && { opacity: .55, pointerEvents: 'none' }])}>
                  <View style={s.patientHeading}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${patient.name}`} onPress={() => { setRecordTab('ficha'); setSelectedName(patient.id ?? null); }} style={themeStyle(({ pressed }) => [s.patientHeading, {flex:1,minWidth:0}, pressed && { opacity: 0.7 }])}>
                    <View style={themeStyle([s.avatar, { backgroundColor: status.tint }])}><Text style={themeStyle([s.initials, { color: status.color }])}>{patient.initials}</Text></View>
                    <View style={themeStyle(s.patientInfo)}><Text style={themeStyle(s.name)}>{patient.name}</Text><Text style={themeStyle(s.muted)}>{patient.treatment}</Text></View>
                    <Ionicons name="open-outline" size={15} color={themeColor(appColor('#A1A1AA', 'text'))} />
                  </Pressable>
                  {canClinical && <PatientSummaryButton patient={patient} />}
                  </View>
                  <View style={themeStyle([s.visit, { backgroundColor: status.tint }])}><Ionicons name="calendar-outline" size={14} color={themeColor(status.color)} /><Text style={themeStyle([s.visitText, { color: status.color }])}>{patient.nextVisit === '—' ? 'Sin próxima cita' : patient.nextVisit}</Text></View>
                  <View style={themeStyle(s.cardFooter)}><View style={themeStyle(s.inline)}><View style={themeStyle(s.dentistAvatar)}><Text style={themeStyle(s.dentistInitials)}>{patient.dentistInitials}</Text></View><Text style={themeStyle(s.caption)}>{patient.dentist}</Text></View><Text style={themeStyle(s.caption)}>Odontólogo</Text></View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Ver historial de ${patient.name}`} onPress={() => { setRecordTab('evolucion'); setSelectedName(patient.id ?? null); }} style={themeStyle(({ hovered, pressed }) => [s.historyButton, (hovered || pressed) && { backgroundColor: appColor('#EEECFF', 'surface') }])}><Ionicons name="time-outline" size={15} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(s.advanceText)}>Ver historial</Text><Ionicons name="chevron-forward" size={14} color={themeColor(appColor('#6D5DFB', 'text'))} /></Pressable>
                  <View style={themeStyle(s.moveRow)}>
                    {stage !== 'pendiente' && <Pressable accessibilityRole="button" accessibilityLabel={`Retroceder etapa de ${patient.name}`} onPress={() => move(patient, stages[stages.indexOf(stage) - 1])} style={themeStyle(s.backButton)}><Ionicons name="arrow-back" color={themeColor(appColor('#71717A', 'text'))} size={15} /></Pressable>}
                    {stage !== 'concluido' ? <Pressable accessibilityRole="button" onPress={() => move(patient, stages[stages.indexOf(stage) + 1])} style={themeStyle(({ pressed }) => [s.advance, pressed && { backgroundColor: appColor('#EEECFF', 'surface') }])}><Text style={themeStyle(s.advanceText)}>{stage === 'pendiente' ? 'Mover a En tratamiento' : 'Mover a Concluidos'}</Text><Ionicons name="arrow-forward" color={themeColor(appColor('#6D5DFB', 'text'))} size={14} /></Pressable> : <Text style={themeStyle(s.finished)}>Etapa: Concluido</Text>}
                  </View>
                </View>
              ))}
              {group.length === 0 && <View style={themeStyle(s.empty)}><Ionicons name="albums-outline" size={24} color={themeColor(appColor('#A1A1AA', 'text'))} /><Text style={themeStyle(s.muted)}>Sin pacientes en esta etapa</Text></View>}
              </View>
            </View>
          );
        })}
      </ScrollView>}
      <PatientRecord patient={selected} tab={recordTab} onTabChange={setRecordTab} onClose={() => setSelectedName(null)} onStageChange={stage => { if (selected) move(selected, stage); }} />
      {creating && <NewPatientModal patients={patients} onClose={() => setCreating(false)} onCreate={async patient => { const saved = await createPatient(patient); setQuery(''); setMine(false); setCreating(false); setCreatedName(saved.name);setRecordTab('ficha');setSelectedName(saved.id ?? null); }} />}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  viewBar:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12},viewButton:{minHeight:40,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,paddingHorizontal:14,borderRadius:9},
  page: { flexGrow: 1, paddingHorizontal: 32, paddingTop: 28, paddingBottom: 24, gap: 20 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  heading: { gap: 6 }, title: { fontFamily: 'Inter', fontSize: 28, fontWeight: '600', letterSpacing: -0.8, color: appColor('#18181B', 'text') },
  muted: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#71717A', 'text') },
  inline: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 }, dot: { width: 7, height: 7, borderRadius: 4 },
  controls: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16 },
  segment: { flexDirection: 'row', padding: 4, borderRadius: 10, backgroundColor: appColor('#F0EFF5', 'surface') }, segmentButton: { paddingHorizontal: 14, minHeight: 38, justifyContent: 'center', borderRadius: 7 }, segmentActive: { backgroundColor: appColor('#FFFFFF', 'surface') }, activeText: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: appColor('#FFFFFF', 'surface'), borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 10, paddingHorizontal: 12, flexBasis: 350, flexShrink: 1 }, input: { flex: 1, minWidth: 0, height: 42, fontFamily: 'Inter', fontSize: 12, outlineWidth: 0, color: appColor('#18181B', 'text') },
  caption: { fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text'), lineHeight: 16 },
  board: { flexGrow: 1, alignItems: 'stretch', gap: 16, paddingBottom: 12 },
  column: { flex: 1, minWidth: 280, minHeight: 360, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), gap: 12 }, columnHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, columnTitle: { fontFamily: 'Inter', fontSize: 13, fontWeight: '600', color: appColor('#18181B', 'text') }, columnNote: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text'), marginTop: -6, marginBottom: 4 },
  count: { minWidth: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#FFFFFF', 'surface') }, countText: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', color: appColor('#52525B', 'text') },
  card: { backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), padding: 14, gap: 12 },
  historyButton: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 8, minHeight: 36, paddingHorizontal: 10 },
  patientHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 }, patientInfo: { flex: 1, gap: 3 }, name: { fontFamily: 'Inter', fontSize: 13, fontWeight: '600', color: appColor('#18181B', 'text') }, avatar: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }, initials: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600' },
  visit: { flexDirection: 'row', alignItems: 'center', gap: 7, padding: 8, borderRadius: 7 }, visitText: { fontFamily: 'Inter', fontSize: 11, fontWeight: '500' }, cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }, dentistAvatar: { width: 22, height: 22, borderRadius: 11, backgroundColor: appColor('#F0F0F3', 'surface'), alignItems: 'center', justifyContent: 'center' }, dentistInitials: { fontFamily: 'Inter', fontSize: 9, color: appColor('#52525B', 'text') },
  moveRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderTopColor: appColor('#F0F0F3', 'border'), paddingTop: 6 }, backButton: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 8 }, advance: { flex: 1, minHeight: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6, borderRadius: 6, gap: 6 }, advanceText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), fontWeight: '500' }, finished: { fontFamily: 'Inter', fontSize: 11, color: appColor('#15803D', 'text') },
  empty: { minHeight: 150, justifyContent: 'center', alignItems: 'center', gap: 12, padding: 16, borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: appColor('#E4E4E7', 'border') }, overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24,24,27,0.3)', padding: 24 }, detail: { width: '100%', maxWidth: 440, backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 20, padding: 24, gap: 12 }, stageOption: { minHeight: 42, paddingHorizontal: 12, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
