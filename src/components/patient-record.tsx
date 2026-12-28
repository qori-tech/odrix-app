import { useNativeTheme } from '@/components/native-theme';
import { withMobileStyles } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';

import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';
import { SESSION_KINDS, validateSession, type SessionDraft } from '@/lib/session-model';
import { useActiveClinic } from './clinic-access';
import { SessionPhotoWorkspace } from './session-photo-workspace';
import {DraftSessionPhotos,useDraftSessionPhotos} from './draft-session-photos';
import { OrthoPhases } from './ortho-phases';
import { ClinicalRefreshButton } from './clinical-section-ui';
import { PersistentConsents } from './persistent-consents';
import { PersistentPatientFinances } from './persistent-patient-finances';
import { useFinancialAccess } from './use-patient-finances';
import type { BoardPatient } from './patient-board';
import { HistoryForm, PatientClinicalSections, TreatmentSection, type ClinicalTab } from './patient-clinical-sections';
import { PatientRecordNavigation, PatientSectionContext } from './patient-record-navigation';
import { PatientCareGuide } from './patient-care-guide';
import { AppointmentModal } from './appointment-modal';
import { recommendedCareStep, sessionPlanChoice, sessionDefaults, sessionFields, sessionNotes, planVisits } from '@/lib/patient-care-flow';
import { usePatientHistory } from './use-patient-history';
import { PatientFilesWorkspace } from './patient-files-workspace';
import { PersistentReminders } from './persistent-reminders';
import { useClinicStore } from './clinic-store';


const KINDS = [...SESSION_KINDS];
const sessionKey = () => `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const STAGES = { pendiente: 'Pendiente', tratamiento: 'En tratamiento', concluido: 'Concluido' } as const;
const localDate = (zone = 'America/Caracas') => { try { return new Date().toLocaleDateString('en-CA', { timeZone: zone }); } catch { return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' }); } };

export function PatientRecord({ initialPlanId, patient, tab, onTabChange: setTab, onClose, onStageChange }: { initialPlanId?: string; patient?: BoardPatient; tab: ClinicalTab; onTabChange: (tab: ClinicalTab) => void; onClose: () => void; onStageChange: (status: BoardPatient['status']) => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { width } = useWindowDimensions();
  const compact = width < 900;
  const { entries: records, sessionsLoading, sessionsError, persistSession, reloadSessions, clinicalRecords, setClinicalRecords, savePatientProfile, canClinical, patientsError, patientAgendaError, patientAgendaLoading, reloadPatientAgenda, profile, treatmentPlans, treatmentsLoading, treatmentsError, treatmentWriteError, savingPlanIds, persistTreatment, reloadTreatments, appointments, saveAppointment, cancelAppointment, canManageAgenda, agendaLoading } = useClinicStore();
  const { clinic } = useActiveClinic();
  const history = usePatientHistory(patient?.id,canClinical);
  const patientKey = patient?.id ?? patient?.name ?? '';
  const draftPhotos=useDraftSessionPhotos(clinic.id,patientKey);
  const [savedSessionId,setSavedSessionId]=useState<string|null>(null);
  const [photoRevision,setPhotoRevision]=useState(0);
  const canFinance = useFinancialAccess();
  const viewTab = tab === 'odontograma' ? 'ficha' : tab === 'presupuestos' ? (canFinance ? tab : 'ficha') : (canClinical ? tab : 'ficha');
  const patientPlans = treatmentPlans[patientKey] ?? [];
  const [planId, setPlanId] = useState<string | null>(null);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [appointmentPlanId, setAppointmentPlanId] = useState('');
  const [details, setDetails] = useState<Record<string,Record<string,string>>>({});
  const planDetails = details[planId ?? ''] ?? {};
  const [changeDate, setChangeDate] = useState(false);
  const [flowNotice, setFlowNotice] = useState('');
  const [timelineFilter, setTimelineFilter] = useState(initialPlanId ?? 'all');
  const [requestKey, setRequestKey] = useState(sessionKey);
  const [busy, setBusy] = useState(false);
  const [photosBusy, setPhotosBusy] = useState(false);
  const [remindersBusy, setRemindersBusy] = useState(false);
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const [consentsBusy, setConsentsBusy] = useState(false);
  const [financeBusy, setFinanceBusy] = useState(false);
  const pending = useRef(false);
  const [sessionMessage, setSessionMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [kind, setKind] = useState(KINDS[0]);
  const [phasesOpen, setPhasesOpen] = useState(false);
  const [date, setDate] = useState(() => localDate(clinic.timezone));
  const [procedure, setProcedure] = useState('');
  const [area, setArea] = useState('');
  const [notes, setNotes] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [error, setError] = useState('');
  const resetForm = () => { draftPhotos.reset();setSavedSessionId(null);setPhasesOpen(false); setEditing(false); setDetails({}); setChangeDate(false); setRequestKey(sessionKey()); setSessionMessage(''); setPlanId(''); setKind(KINDS[0]); setDate(localDate(clinic.timezone)); setProcedure(''); setArea(''); setNotes(''); setFollowUp(''); setError(''); };
  const clearForm = () => { if (!pending.current) resetForm(); };
  const close = () => { if (pending.current || photosBusy || remindersBusy || documentsBusy || consentsBusy || financeBusy || appointmentOpen) return; clearForm(); setFlowNotice(''); setTimelineFilter('all'); setTab('ficha'); onClose(); };
  const save = async () => {
    if (!patient?.id || pending.current || photosBusy) return;
    const hadPhotos=draftPhotos.files.length>0;
    const draft: SessionDraft = { requestKey, date, kind, procedure: procedure.trim(), area: area.trim(), notes: sessionNotes(notes, planDetails), followUp: followUp.trim(), planId:planId??'' };
    if(!savedSessionId){
      if (planId === null) { setError('Selecciona un tratamiento o elige Atención general antes de guardar.'); return; }
      if (!notes.trim()) { setError('Completa las observaciones de la sesión.'); return; }
      if (date > localDate(clinic.timezone)) { setError('Para una visita futura, agenda una cita.'); return; }
      const validation = validateSession(draft); if (validation) { setError(validation); return; }
    }
    pending.current = true; setBusy(true); setError(''); setSessionMessage('');
    try {
      let target=savedSessionId;
      if(!target){
        const saved = await persistSession(patient.id, draft);
        const matches = saved.date === draft.date && saved.kind === draft.kind && saved.procedure === draft.procedure && saved.area === draft.area && saved.notes === draft.notes && saved.followUp === draft.followUp && (saved.planId ?? '') === (draft.planId ?? '');
        if(!matches){setRequestKey(sessionKey());setError('Se recuperó una atención ya guardada. Revisa los registros antes de añadir otra.');return;}
        target=saved.id;setSavedSessionId(target);
      }
      const uploaded=await draftPhotos.upload(target);
      setPhotoRevision(value=>value+1);
      if(!uploaded){setError('La sesión ya está guardada. Reintenta las fotos pendientes o quítalas para finalizar. No se creará otra sesión.');return;}
      setAppointmentPlanId(planId??'');setTimelineFilter(planId||'general');resetForm();
      setSessionMessage(hadPhotos?'Sesión y fotografías guardadas. Puedes programar el siguiente control.':'Sesión guardada. Puedes programar el siguiente control.');
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo guardar la atención.'); }
    finally { pending.current = false; setBusy(false); }
  };
  const entries = patient ? records[patientKey] ?? [] : [];
  const operationBusy = busy || photosBusy || remindersBusy || documentsBusy || consentsBusy || financeBusy || history.historySaving;
  const selectedPlan = patientPlans.find(plan => plan.id === planId);
  const isOrtho = selectedPlan?.title.trim().toLowerCase() === 'ortodoncia';
  const fields = sessionFields(selectedPlan?.title ?? '');
  const selectPlan = (id: string | null) => {
    const plan = patientPlans.find(p => p.id === id);
    const uniqueTitle = plan && patientPlans.filter(p => p.title.trim().toLowerCase() === plan.title.trim().toLowerCase()).length === 1;
    const visits = canManageAgenda && plan && uniqueTitle ? planVisits(patientKey, plan, appointments) : [];
    const defaults = sessionDefaults(plan, entries, visits, localDate(clinic.timezone));
    setPlanId(id); setKind(defaults.kind); setArea(defaults.area); setDate(defaults.date);
    setChangeDate(false); setError('');
  };
  const beginSession = (preferredId?: string) => {
    if (operationBusy || sessionsLoading || sessionsError || treatmentsLoading || treatmentsError) return;
    resetForm(); selectPlan(preferredId === 'general' ? '' : sessionPlanChoice(patientPlans, preferredId));
    setTab('evolucion'); setEditing(true); setFlowNotice('');
  };
  const scheduleControl = () => { if (canManageAgenda && !operationBusy && !agendaLoading) { setFlowNotice('');setAppointmentOpen(true); } };
  const suggestedPlanId = sessionPlanChoice(patientPlans);
  const suggestedPlan = patientPlans.find(plan => plan.id === appointmentPlanId);
  const schedulePlan = (id: string) => { setAppointmentPlanId(id); scheduleControl(); };
  const firstVisit = suggestedPlan && !entries.some(entry => entry.planId === suggestedPlan.id);
  const today = localDate(clinic.timezone);
  return (
    <><Modal transparent visible={!!patient} animationType="fade" onRequestClose={close}>
      <View style={themeStyle([s.overlay, compact && s.overlayCompact])}><View style={themeStyle(s.sheet)}>
        <View style={themeStyle(s.sheetHeader)}>
          <View><Text style={themeStyle(s.eyebrow)}>FICHA DEL PACIENTE</Text><Text style={themeStyle(s.title)}>{patient?.name}</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar ficha" disabled={busy || photosBusy || remindersBusy || documentsBusy || consentsBusy || financeBusy} onPress={close} style={themeStyle(s.iconButton)}><Ionicons name="close" color={themeColor(appColor('#71717A', 'text'))} size={22} /></Pressable>
        </View>
        <View style={themeStyle([s.workspace, compact && s.workspaceCompact])}>
        <PatientRecordNavigation section={viewTab} onChange={setTab} compact={compact} canClinical={canClinical} canFinance={canFinance} disabled={operationBusy || appointmentOpen} />
        <View style={themeStyle(s.contentPanel)}>
        <PatientSectionContext section={viewTab} compact={compact} />
        <ScrollView key={`${patientKey}-${viewTab}`} style={themeStyle(s.contentScroll)} contentContainerStyle={themeStyle([s.body, compact && s.bodyCompact])} keyboardShouldPersistTaps="handled">
          {patient && <>
            {!!flowNotice && <Text accessibilityLiveRegion="polite" style={themeStyle(s.flowNotice)}>{flowNotice}</Text>}
            {viewTab === 'tratamientos' && <>
              {treatmentsLoading && <Text style={themeStyle(s.muted)}>Cargando tratamientos…</Text>}
              {!!(treatmentsError || treatmentWriteError) && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{treatmentsError || treatmentWriteError}</Text>}
              {!treatmentsLoading && !treatmentsError && <TreatmentSection onSchedule={canManageAgenda && !agendaLoading ? schedulePlan : undefined} visitsStatus={sessionsLoading ? 'Consultando atenciones…' : sessionsError ? 'Atenciones no disponibles' : undefined} key={patientKey} plans={patientPlans} dentist={profile.name} visits={id => entries.filter(entry=>entry.planId===id).length} onSave={plan=>persistTreatment(patient.id ?? '',plan)} onRecord={id=>{ setTimelineFilter(id);beginSession(id); }} />}
              <Pressable accessibilityRole="button" disabled={treatmentsLoading || !!savingPlanIds.length} onPress={reloadTreatments} style={themeStyle(s.secondary)}><Text style={themeStyle(s.chipText)}>Descartar y recargar tratamientos</Text></Pressable>
            </>}
            {!!patientsError && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{patientsError}</Text>}
            {viewTab === 'recordatorios' && patient.id && <PersistentReminders key={patient.id} patientId={patient.id} onBusyChange={setRemindersBusy} />}
            {viewTab === 'presupuestos' && <PersistentPatientFinances key={patientKey} patientId={patientKey} plans={patientPlans} onBusyChange={setFinanceBusy} />}
            {viewTab === 'documentos' && <PatientFilesWorkspace key={patientKey} patientId={patientKey} patientName={patient.name} plans={patientPlans} plansUnavailable={treatmentsLoading || !!treatmentsError} onDocumentsBusy={setDocumentsBusy} />}
            {viewTab === 'consentimientos' && <PersistentConsents key={patientKey} patientId={patientKey} plans={patientPlans} plansUnavailable={treatmentsLoading || !!treatmentsError} onBusyChange={setConsentsBusy} />}
            {!!history.history.allergies && <View style={themeStyle(s.alert)}><Text style={themeStyle(s.alertText)}>Alergias registradas: {history.history.allergies}</Text></View>}
            {viewTab !== 'antecedentes' && (history.historyLoading || !!history.historyError) && canClinical && <Text style={themeStyle(s.muted)}>{history.historyLoading ? 'Consultando antecedentes…' : 'Antecedentes no disponibles. Revísalos en su pestaña.'}</Text>}
            {viewTab === 'antecedentes' && <>
              {history.historyLoading && <Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>Cargando antecedentes…</Text>}
              {!!history.historyError && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{history.historyError}</Text>}
              {!history.historyLoading && !history.historyError && <HistoryForm key={history.historyKey} data={history.history} onSave={async value => { await history.saveHistory(value); }} />}
              <Pressable accessibilityRole="button" accessibilityLabel="Descartar cambios y recargar antecedentes" disabled={history.historySaving || history.historyLoading} onPress={history.reloadHistory} style={themeStyle(s.secondary)}><Text style={themeStyle(s.chipText)}>Descartar y recargar</Text></Pressable>
            </>}
            {viewTab === 'ficha' && <>
            {canClinical && <PatientCareGuide reviewed={history.history.reviewed} historyReady={!history.historyLoading && !history.historyError} plans={patientPlans} plansReady={!treatmentsLoading && !treatmentsError} sessionsReady={!sessionsLoading && !sessionsError} sessionCount={entries.length} disabled={operationBusy} canSchedule={canManageAgenda && !agendaLoading} onHistory={() => setTab('antecedentes')} onTreatment={() => setTab('tratamientos')} onSession={() => beginSession()} onAppointment={() => schedulePlan(suggestedPlanId ?? '')} />}
            <View style={themeStyle(s.summary)}>
              <View style={themeStyle(s.summaryItem)}><Text style={themeStyle(s.label)}>Tratamiento principal</Text><Text style={themeStyle(s.value)}>{patient.treatment}</Text></View>
              <View style={themeStyle(s.summaryItem)}><Text style={themeStyle(s.label)}>Odontólogo responsable</Text><Text style={themeStyle(s.value)}>{patient.dentist}</Text></View>
              <View style={themeStyle(s.summaryItem)}><Text style={themeStyle(s.label)}>Última visita registrada</Text><Text style={themeStyle(s.value)}>{entries[0]?.date ?? patient.lastVisit}</Text></View>
              <View style={themeStyle(s.summaryItem)}><Text style={themeStyle(s.label)}>Próxima cita</Text><Text style={themeStyle(s.value)}>{patient.nextVisit === '—' ? 'Sin cita programada' : patient.nextVisit}</Text>{!!patientAgendaError && <><Text accessibilityRole="alert" style={themeStyle(s.label)}>{patientAgendaError}</Text><Pressable accessibilityRole="button" disabled={patientAgendaLoading} onPress={() => void reloadPatientAgenda()}><Text style={themeStyle(s.label)}>Actualizar próximas citas</Text></Pressable></>}</View>
            </View>
            <View style={themeStyle(s.stageRow)}><Text style={themeStyle(s.label)}>Etapa del paciente · no modifica sus planes de tratamiento</Text><View style={themeStyle(s.chips)}>{(Object.keys(STAGES) as (keyof typeof STAGES)[]).map(stage => <Pressable key={stage} accessibilityRole="button" accessibilityState={{ selected: patient.status === stage }} onPress={() => onStageChange(stage)} style={themeStyle([s.chip, patient.status === stage && s.chipSelected])}><Text style={themeStyle([s.chipText, patient.status === stage && s.chipTextSelected])}>{STAGES[stage]}</Text></Pressable>)}</View></View>
            </>}
            {viewTab !== 'evolucion' && viewTab !== 'documentos' && viewTab !== 'consentimientos' && viewTab !== 'presupuestos' && <PatientClinicalSections patientName={patient.name} canClinical={canClinical} onSaveProfile={async profile => { await savePatientProfile(patient, profile); }} onProfileSavedNext={() => { const step = recommendedCareStep(history.history.reviewed, patientPlans);if(step==='evolucion')beginSession();else setTab(step); }} name={patientKey} dentist={patient.dentist} initialProfile={patient.profile} tab={viewTab} records={clinicalRecords} setRecords={setClinicalRecords} visits={id => entries.filter(e => e.planId === id).length} onRecord={id => { setTimelineFilter(id); beginSession(id); }} />}
            {viewTab === 'evolucion' && <>
            {sessionsLoading && <Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>Cargando sesiones…</Text>}
            {!!(sessionsError || treatmentsError) && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{sessionsError || treatmentsError}</Text>}
            {!!sessionMessage && <View style={themeStyle(s.nextStep)}><Text accessibilityLiveRegion="polite" style={themeStyle(s.flowNotice)}>{sessionMessage}</Text>{canManageAgenda && <Pressable accessibilityRole="button" disabled={operationBusy || agendaLoading} onPress={scheduleControl} style={themeStyle(s.primary)}><Ionicons name="calendar-outline" size={16} color={themeColor("#FFFFFF")} /><Text style={themeStyle(s.primaryText)}>Programar siguiente cita</Text></Pressable>}</View>}
            <View style={themeStyle(s.sectionHeader)}><View style={themeStyle({ gap: 4 })}><Text style={themeStyle(s.sectionTitle)}>Registro de sesiones</Text><Text style={themeStyle(s.muted)}>Procedimientos, evolución y fotos de cada visita.</Text></View><View style={themeStyle(s.headerActions)}><ClinicalRefreshButton accessibilityLabel="Actualizar historial clínico" disabled={busy || photosBusy} loading={sessionsLoading} onPress={reloadSessions} />{!editing && <Pressable accessibilityRole="button" disabled={photosBusy || sessionsLoading || !!sessionsError || treatmentsLoading || !!treatmentsError} onPress={() => beginSession(timelineFilter)} style={themeStyle(s.primary)}><Ionicons name="add" size={16} color={themeColor(appColor('#FFFFFF', 'text'))} /><Text style={themeStyle(s.primaryText)}>Registrar sesión</Text></Pressable>}</View></View>
            {editing && <View style={themeStyle([s.form, busy && { pointerEvents: 'none', opacity: .65 }])}>
              <View pointerEvents={savedSessionId?'none':'auto'} style={{gap:12,opacity:savedSessionId?0.65:1}}>
              <Text style={themeStyle(s.sectionTitle)}>Registrar sesión</Text>
              <Text style={themeStyle(s.label)}>Tratamiento asociado</Text>
              <View style={themeStyle(s.chips)}>{[{ id: '', title: 'Atención general' }, ...patientPlans].map(plan => <Pressable key={plan.id} accessibilityRole="button" accessibilityState={{ selected: planId === plan.id }} onPress={() => plan.id !== planId && selectPlan(plan.id)} style={themeStyle([s.chip, planId === plan.id && s.chipSelected])}><Text style={themeStyle(s.chipText)}>{plan.title}{plan.id && patientPlans.filter(p=>p.title===plan.title).length > 1 ? ' · ' + patientPlans.find(p=>p.id===plan.id)?.start : ''}</Text></Pressable>)}</View>
              {selectedPlan && <Text style={themeStyle(s.muted)}>Inicio del tratamiento · {selectedPlan.start.split('-').reverse().join('/')}</Text>}
              <Text style={themeStyle(s.label)}>Tipo de atención</Text>
              <View style={themeStyle(s.chips)}>{KINDS.map(value => <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: kind === value }} onPress={() => { setKind(value); setPhasesOpen(isOrtho && value === 'Control de evolución'); }} style={themeStyle([s.chip, kind === value && s.chipSelected])}><Text style={themeStyle([s.chipText, kind === value && s.chipTextSelected])}>{value}</Text></Pressable>)}</View>
              {isOrtho && selectedPlan && kind === 'Control de evolución' && <OrthoPhases
                key={selectedPlan.id} patientId={patientKey} planId={selectedPlan.id}
                patient={patient.name} open={phasesOpen} show={() => setPhasesOpen(true)} close={() => setPhasesOpen(false)} />}
              <View style={themeStyle(s.formRow)}>
                {changeDate ? <Field grid label="Fecha de la sesión *" value={date} onChangeText={setDate} inputType="date" maxDate={today} placeholder="AAAA-MM-DD" /> :
                  <Pressable accessibilityRole="button" onPress={() => setChangeDate(true)} style={themeStyle(s.secondary)}>
                    <Text style={themeStyle(s.chipText)}>Sesión · {date === today ? 'Hoy, ' : ''}{date.split('-').reverse().join('/')} · Cambiar</Text>
                  </Pressable>}
                <Field grid label="Pieza o zona (opcional)" maxLength={160} value={area} onChangeText={setArea} placeholder="Ej. pieza 21, arcada superior" />
              </View>
              <Field label="Procedimiento realizado *" maxLength={500} value={procedure} onChangeText={setProcedure} placeholder="¿Qué se realizó en esta visita?" />
              {!!fields.length && <View style={themeStyle(s.formRow)}>{fields.map(label =>
                <Field key={label} grid label={label + ' (opcional)'} maxLength={250} value={planDetails[label] ?? ''}
                  onChangeText={value => setDetails(current => ({...current,[planId ?? '']:{...planDetails,[label]:value}}))} placeholder={label} />
              )}</View>}
              <Field label="Observaciones y evolución *" maxLength={8000} value={notes} onChangeText={setNotes} placeholder="Describe lo realizado y las observaciones de esta atención" multiline />
              <Field label="Seguimiento (opcional)" maxLength={4000} value={followUp} onChangeText={setFollowUp} placeholder="Próximos pasos indicados por el odontólogo" multiline />
              </View>
              {!!savedSessionId&&<Text accessibilityLiveRegion="polite" style={themeStyle(s.flowNotice)}>Sesión guardada · Revisa las fotografías pendientes.</Text>}
              <DraftSessionPhotos draft={draftPhotos} disabled={busy}/>
              {!!error && <Text accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}
              <View style={themeStyle(s.formActions)}><Pressable accessibilityRole="button" disabled={busy} onPress={clearForm} style={themeStyle(s.secondary)}><Text style={themeStyle(s.chipText)}>{savedSessionId?'Cerrar registro':'Cancelar'}</Text></Pressable><Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ busy, disabled: busy }} onPress={() => void save()} style={themeStyle(s.primary)}><Text style={themeStyle(s.primaryText)}>{busy ? 'Guardando…' : savedSessionId ? draftPhotos.files.length?'Reintentar fotografías':'Finalizar registro' : 'Guardar sesión'}</Text></Pressable></View>
            </View>}
            {!sessionsLoading && !sessionsError && <SessionPhotoWorkspace onStartSession={operationBusy||treatmentsLoading||!!treatmentsError?undefined:id=>beginSession(id)} key={`${patientKey}-${photoRevision}`} patientId={patientKey} entries={entries} plans={patientPlans} filter={timelineFilter} onFilter={setTimelineFilter} onBusyChange={setPhotosBusy} />}
            </>}
          </>}
        </ScrollView>
        </View>
        </View>
        
      </View></View>
    </Modal>
    {appointmentOpen && patient?.id && canManageAgenda && <AppointmentModal date={firstVisit && suggestedPlan.start > today ? suggestedPlan.start : today} events={appointments} initialPatient={{ id: patient.id, name: patient.name, dentistId: patient.assignedUserId, treatment: suggestedPlan ? firstVisit ? suggestedPlan.title : `Control: ${suggestedPlan.title}`.slice(0,160) : 'Control de seguimiento' }} onClose={() => setAppointmentOpen(false)} onSave={async event => { const saved = await saveAppointment(event); setAppointmentOpen(false); setFlowNotice(`Cita programada: ${saved.date.split('-').reverse().join('/')} · ${saved.time}.`); }} onCancel={async(id,reason) => { const current=appointments.find(event=>event.id===id);if(!current)throw new Error('Recarga la cita antes de cancelarla.');await cancelAppointment(current,reason);setAppointmentOpen(false); }} />}
    </>
  );
}


const baseStyles = StyleSheet.create({
  headerActions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  overlay: { flex: 1, backgroundColor: 'rgba(24,24,27,0.35)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  overlayCompact: { padding: 12 },
  sheet: { width: '100%', maxWidth: 1120, height: '90%', backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 22, overflow: 'hidden' },
  workspace: { flex: 1, minHeight: 0, flexDirection: 'row' },
  workspaceCompact: { flexDirection: 'column' },
  contentPanel: { flex: 1, minWidth: 0, minHeight: 0 },
  nextStep: { padding: 14, borderRadius: 10, gap: 12, alignItems: 'flex-start', backgroundColor: appColor('#EDF8F0', 'surface') }, flowNotice: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#15803D', 'text') },
  contentScroll: { flex: 1, minWidth: 0, minHeight: 0 },
  bodyCompact: { padding: 16, gap: 20 },
  draftPhotoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  draftPhoto: { flexBasis: 160, flexGrow: 1, minWidth: 0, gap: 6 },
  draftPhotoImage: { width: '100%', height: 130, borderRadius: 8, backgroundColor: appColor('#F8F9FC', 'surface') },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 24, borderBottomWidth: 1, borderColor: appColor('#E4E4E7', 'border'), gap: 16 },
  eyebrow: { fontFamily: 'Inter', fontSize: 10, letterSpacing: 1.5, color: appColor('#6D5DFB', 'text'), fontWeight: '600', marginBottom: 7 }, title: { fontFamily: 'Inter', fontSize: 26, fontWeight: '600', color: appColor('#18181B', 'text') }, iconButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColor('#F8F9FC', 'surface') },
  body: { padding: 24, gap: 24 }, summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, padding: 20, backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 12 }, summaryItem: { flexBasis: 220, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 6 }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text'), lineHeight: 17 }, value: { fontFamily: 'Inter', fontSize: 13, fontWeight: '500', color: appColor('#18181B', 'text') },
  alert: { backgroundColor: appColor('#FFF7E6', 'surface'), padding: 12, borderRadius: 8 }, alertText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#92400E', 'text'), lineHeight: 19 },
  stageRow: { gap: 10 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, backgroundColor: appColor('#F4F4F7', 'surface'), justifyContent: 'center' }, chipSelected: { backgroundColor: appColor('#EEECFF', 'surface') }, chipText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#52525B', 'text') }, chipTextSelected: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, sectionTitle: { fontFamily: 'Inter', fontSize: 16, lineHeight: 23, fontWeight: '600', color: appColor('#18181B', 'text') }, muted: { fontFamily: 'Inter', fontSize: 12, color: appColor('#71717A', 'text'), lineHeight: 19 }, primary: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 8, paddingHorizontal: 14, backgroundColor: appColor('#6D5DFB', 'surface') }, primaryText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#FFFFFF', 'text') }, secondary: { minHeight: 40, justifyContent: 'center', paddingHorizontal: 14 },
  form: { padding: 20, borderWidth: 1, borderColor: appColor('#DED9FC', 'border'), borderRadius: 12, gap: 14 }, formRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 }, formActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 }, error: { fontFamily: 'Inter', fontSize: 12, color: appColor('#BE3948', 'text') },
  empty: { padding: 28, alignItems: 'center', gap: 10, backgroundColor: appColor('#FAFAFC', 'surface'), borderRadius: 12 }, entry: { borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 12, padding: 18, gap: 12 }, entryKind: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), fontWeight: '500' }, entryNotes: { fontFamily: 'Inter', fontSize: 13, color: appColor('#52525B', 'text'), lineHeight: 21 }, followUp: { backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 8, padding: 12, gap: 4 }, sheetFooter: { borderTopWidth: 1, borderColor: appColor('#E4E4E7', 'border'), paddingVertical: 12, paddingHorizontal: 24 }, footerText: { fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text'), lineHeight: 16 },
});

const s = withMobileStyles(baseStyles, {
  overlay: { padding: 8 }, overlayCompact: { padding: 8 }, sheet: { height: '94%', borderRadius: 22 }, sheetHeader: { padding: 16, gap: 10 }, title: { fontSize: 21 }, eyebrow: { fontSize: 9 }, iconButton: { width: 44, height: 44, borderRadius: 14 }, body: { padding: 16, gap: 18 }, bodyCompact: { padding: 16, gap: 18 }, summary: { padding: 14, gap: 14, borderRadius: 14 }, summaryItem: { flexBasis: 180 }, sectionTitle: { fontSize: 15 }, muted: { fontSize: 11, lineHeight: 17 }, value: { fontSize: 12, lineHeight: 18 }, primary: { minHeight: 44, borderRadius: 12, paddingHorizontal: 12 }, primaryText: { fontSize: 12 }, secondary: { minHeight: 44, borderRadius: 12 }, chip: { minHeight: 44, borderRadius: 12, justifyContent: 'center' }, chipText: { fontSize: 11 }, sheetFooter: { paddingHorizontal: 16, paddingVertical: 12 }, footerText: { fontSize: 10, lineHeight: 16 }, empty: { minHeight: 140, padding: 18 },
});
