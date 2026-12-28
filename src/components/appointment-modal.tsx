import { useNativeTheme } from '@/components/native-theme';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { createServiceId } from '@/lib/services-model';
import { resolveAppointmentProfessional, validateAppointmentData } from '@/lib/appointments-model';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';
import { validDate } from './patient-clinical-sections';
import { APPOINTMENT_STATUS, appointmentConflict, appointmentEnd, type Appointment } from './agenda-model';
import { useClinicStore } from './clinic-store';
import { appointmentHoursError, scheduleForDate } from './clinic-settings';
import { AppointmentServicePicker } from './appointment-service-picker';
import { serviceMoney } from './service-model';

export function AppointmentModal({ appointment, date, events, onClose, onSave, onCancel, initialPatient }: {
  appointment?: Appointment; date: string; events: Appointment[]; onClose: () => void;
  initialPatient?: { id: string; name: string; dentistId?: string; treatment?: string };
  onSave: (event: Appointment) => Promise<void>; onCancel: (id: string, reason: string) => Promise<void>;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { settings, services, servicesLoading, servicesError, reloadServices, members, teamLoading, teamError, reloadTeam, agendaPatients, agendaLoading, canManageTeam, canAddTeam, saveTeamMember } = useClinicStore();
  const dentists = members.filter(member => member.canAttend);
  const [mode, setMode] = useState<'detail' | 'form' | 'cancel'>(appointment ? 'detail' : 'form');
  const [rawDraft, setDraft] = useState<Appointment>(() => {
    if (appointment) return appointment;
    const dentist = resolveAppointmentProfessional(members,undefined,initialPatient?.dentistId);
    return { id: createServiceId(), date, patient: initialPatient?.name ?? '', patientId: initialPatient?.id, treatment: initialPatient?.treatment ?? '', dentist: dentist?.name ?? '', dentistId: initialPatient?.dentistId ?? dentist?.id, time: scheduleForDate(settings, date)?.from ?? '09:00', duration: settings.duration, status: 'pendiente', notes: '' };
  });
  const professional = resolveAppointmentProfessional(members,rawDraft.dentistId,initialPatient?.dentistId);
  const draft = !appointment && professional ? {...rawDraft,dentistId:professional.id,dentist:professional.name} : rawDraft;
  const needsEnable = !appointment && professional && !professional.canAttend ? professional : undefined;
  const canEnable = !!needsEnable && canManageTeam && (!needsEnable.isOwner || canAddTeam);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy,setBusy]=useState(false);const pending=useRef(false);const [patientQuery,setPatientQuery]=useState('');
  const close=()=>{if(!pending.current)onClose();};
  const perform=async(work:()=>Promise<void>)=>{if(pending.current||agendaLoading)return;pending.current=true;setBusy(true);setError('');try{await work();}catch(failure){setError(failure instanceof Error?failure.message:'No se pudo guardar la cita.');}finally{pending.current=false;setBusy(false);}};
  const update = <K extends keyof Appointment>(key: K, value: Appointment[K]) => { if(pending.current)return;setDraft(current => ({ ...current, [key]: value })); setError(''); };
  const save = () => {
    const clean = { ...draft, patient: draft.patient.trim().replace(/\s+/g, ' '), treatment: draft.treatment.trim(), date: draft.date.trim(), time: draft.time.trim(), notes: draft.notes.trim() };
    if (!clean.patientId) {setError('Selecciona un paciente registrado.');return;}
    if (teamLoading || teamError) {setError('Espera a que se cargue el equipo o pulsa Reintentar equipo.');return;}
    if (needsEnable) {setError(`${needsEnable.name} necesita estar habilitado para atender citas. Usa Habilitar para citas o selecciona otro profesional.`);return;}
    if (!clean.dentistId) {setError('Selecciona un profesional habilitado para atender citas.');return;}
    const validation=validateAppointmentData(clean);if(validation){setError(validation);return;}
    if (clean.serviceId && (servicesLoading || servicesError)) { setError('Espera a que se cargue el catálogo antes de guardar esta cita.'); return; }
    if (clean.patient.length < 3 || !clean.treatment) { setError('Completa el nombre del paciente y el tratamiento.'); return; }
    if (!clean.dentist.trim()) { setError('Selecciona un profesional para la cita.'); return; }
    const slotChanged=!appointment||['date','time','duration','patientId','dentistId'].some(key=>clean[key as keyof Appointment]!==appointment[key as keyof Appointment]);
    if (slotChanged && (teamLoading || teamError || !dentists.some(member => member.id === clean.dentistId))) { setError('Carga el equipo y selecciona un profesional que pueda atender citas.'); return; }
    if (clean.serviceId && clean.serviceId !== appointment?.serviceId && !services.find(service => service.id === clean.serviceId)?.active) { setError('El servicio seleccionado ya no está activo. Elige otro servicio.'); return; }
    if (!validDate(clean.date)) { setError('Introduce una fecha válida con el formato AAAA-MM-DD.'); return; }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clean.time)) { setError('Introduce una hora válida con el formato HH:MM.'); return; }
    const hoursError = appointmentHoursError(clean.date, clean.time, clean.duration, settings);
    if (slotChanged && hoursError) { setError(hoursError); return; }
    const conflict = appointmentConflict(clean, events, settings.buffer);
    if (slotChanged && conflict) { setError(`Hay otra cita para este paciente o profesional de ${conflict.time} a ${appointmentEnd(conflict)}. Respeta también el margen de ${settings.buffer} min entre citas del mismo profesional.`); return; }
    void perform(()=>onSave(clean));
  };
  const enterMode = (next: typeof mode) => { if(pending.current)return;setError(''); setMode(next); };
  const details = appointment ?? draft;
  const status = APPOINTMENT_STATUS[details.status];
  const daySchedule = scheduleForDate(settings, draft.date);
  const enableProfessional = () => {
    if (!needsEnable || !canEnable) return;
    const member = needsEnable;
    void perform(async()=>{
      const saved = await saveTeamMember({name:member.name,role:member.role,email:member.email??'',phone:member.phone??'',
        availability:member.availability,canAttend:true},createServiceId(),member.accessRoleId??'',member);
      setDraft(previous=>({...previous,dentistId:saved.id,dentist:saved.name}));
    });
  };
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={themeStyle(s.overlay)}><View accessibilityViewIsModal style={themeStyle(s.sheet)}>
      <View style={themeStyle(s.header)}><View style={themeStyle(s.heading)}><View style={themeStyle(s.icon)}><Ionicons name={mode === 'cancel' ? 'calendar-clear-outline' : 'calendar-outline'} color={themeColor(appColor('#6D5DFB', 'text'))} size={22} /></View><View style={themeStyle({ flex: 1, gap: 5 })}><Text accessibilityRole="header" style={themeStyle(s.title)}>{mode === 'cancel' ? 'Cancelar cita' : mode === 'detail' ? 'Detalle de la cita' : appointment ? 'Editar cita' : 'Nueva cita'}</Text>{mode === 'cancel' && <Text style={themeStyle(s.muted)}>Se conservará en la agenda.</Text>}</View></View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar cita" onPress={close} style={themeStyle(s.close)}><Ionicons name="close" size={22} color={themeColor(appColor('#71717A', 'text'))} /></Pressable></View>
      <ScrollView pointerEvents={busy?'none':'auto'} style={themeStyle({ flexShrink: 1 })} contentContainerStyle={themeStyle(s.body)} keyboardShouldPersistTaps="handled">
        {mode === 'form' ? <>
          <Text style={themeStyle(s.sectionTitle)}>Paciente y atención</Text>
          {initialPatient && !appointment ? <View style={themeStyle(s.summary)}><View style={themeStyle({ gap: 4 })}><Text style={themeStyle(s.label)}>Paciente de esta ficha</Text><Text style={themeStyle(s.value)}>{initialPatient.name}</Text></View></View> : <View style={themeStyle(s.formGroup)}>
          <Field autoFocus readOnly={busy} label="Paciente *" placeholder="Buscar paciente registrado" value={patientQuery} onChangeText={setPatientQuery} />
          <ScrollView style={themeStyle({maxHeight:132,flexGrow:0})} keyboardShouldPersistTaps="handled" contentContainerStyle={themeStyle({gap:6})}>{agendaPatients.filter(p=>p.name.toLocaleLowerCase('es').includes(patientQuery.trim().toLocaleLowerCase('es'))).slice(0,20).map(patient=><Pressable key={patient.id} accessibilityRole="button" accessibilityLabel={`Seleccionar paciente ${patient.name}`} disabled={busy} accessibilityState={{selected:draft.patientId===patient.id}} onPress={()=>{setDraft(current=>({...current,patientId:patient.id,patient:patient.name}));setError('');}} style={themeStyle([s.chip,draft.patientId===patient.id&&s.chipActive])}><Text style={themeStyle(s.chipText)}>{patient.name}</Text><Text style={themeStyle(s.label)}>{patient.id.slice(0,8)}</Text></Pressable>)}</ScrollView>
          {draft.patientId&&<View style={themeStyle(s.inlineHint)}><Ionicons name="checkmark-circle" size={16} color={themeColor(appColor('#6D5DFB','text'))}/><Text style={themeStyle(s.selectedPatient)}>{draft.patient}</Text></View>}
          {!agendaPatients.some(p=>p.name.toLocaleLowerCase('es').includes(patientQuery.trim().toLocaleLowerCase('es')))&&<Text style={themeStyle(s.muted)}>No se encontraron pacientes. Regístralo en Pacientes.</Text>}
          </View>}
          <View style={themeStyle(s.formGroup)}>
          {servicesLoading ? <Text style={themeStyle(s.muted)}>Consultando catálogo…</Text> : servicesError ? <View style={themeStyle({gap:8})}><Text accessibilityRole="alert" style={themeStyle(s.muted)}>{servicesError}</Text><Pressable accessibilityRole="button" onPress={() => void reloadServices()}><Text style={themeStyle(s.activeText)}>Reintentar catálogo</Text></Pressable></View> : <AppointmentServicePicker services={services} selectedId={draft.serviceId} onSelect={service => { setDraft(current => service ? { ...current, serviceId: service.id, servicePriceCents: service.priceCents, serviceCurrency: service.currency, treatment: service.name, duration: service.duration } : { ...current, serviceId: undefined, servicePriceCents: undefined, serviceCurrency: undefined, treatment: current.serviceId ? '' : current.treatment, duration: current.serviceId ? settings.duration : current.duration }); setError(''); }} />}
          <Field label="Tratamiento o motivo *" placeholder="Ej. Control de ortodoncia" maxLength={160} readOnly={!!draft.serviceId} value={draft.treatment} onChangeText={value => update('treatment', value)} />
          {draft.servicePriceCents !== undefined && draft.serviceCurrency && <Text style={themeStyle(s.muted)}>Precio de referencia: {serviceMoney(draft.servicePriceCents, draft.serviceCurrency)}. Duración ajustable.</Text>}
          </View>
          <View style={themeStyle(s.controlGroup)}><Text style={themeStyle(s.label)}>Profesional responsable *</Text>{teamLoading?<Text style={themeStyle(s.muted)}>Consultando equipo…</Text>:teamError?<View style={themeStyle({gap:8})}><Text accessibilityRole="alert" style={themeStyle(s.muted)}>{teamError}</Text><Pressable accessibilityRole="button" onPress={()=>void reloadTeam()}><Text style={themeStyle(s.activeText)}>Reintentar equipo</Text></Pressable></View>:<View style={themeStyle(s.chips)}>{dentists.map(dentist => <Pressable key={dentist.id} accessibilityRole="button" accessibilityState={{ selected: draft.dentistId === dentist.id }} disabled={busy} onPress={()=>{if(pending.current)return;setDraft(current=>({...current,dentist:dentist.name,dentistId:dentist.id}));setError('');}} style={themeStyle([s.chip, draft.dentistId === dentist.id && s.chipActive])}><Text style={themeStyle([s.chipText, draft.dentistId === dentist.id && s.activeText])}>{dentist.name}</Text></Pressable>)}{!dentists.length&&<Text style={themeStyle(s.muted)}>Activa «Puede atender citas» en la ficha de un miembro.</Text>}</View>}
          </View>
          {!teamLoading && !teamError && needsEnable && <View style={themeStyle(s.formGroup)}>
            <Text style={themeStyle(s.sectionTitle)}>{needsEnable.name}</Text>
            <Text style={themeStyle(s.muted)}>Es el profesional asignado, pero todavía no está habilitado para atender citas.</Text>
            {canEnable ? <Button disabled={busy} label={busy?'Habilitando…':'Habilitar para citas'} onPress={enableProfessional}/>
              : <Text style={themeStyle(s.muted)}>El administrador puede habilitarlo desde Equipo. También puedes seleccionar otro profesional habilitado.</Text>}
          </View>}
          {!teamLoading && !teamError && initialPatient?.dentistId && !members.some(member=>member.id===initialPatient.dentistId) &&
            <Text accessibilityRole="alert" style={themeStyle(s.error)}>El profesional asignado ya no está en el equipo. Selecciona otro profesional habilitado.</Text>}
          <View style={themeStyle(s.divider)} /><Text style={themeStyle(s.sectionTitle)}>Fecha y horario</Text>
          <View style={themeStyle(s.grid)}><Field grid label="Fecha de la cita *" inputType="date" placeholder="AAAA-MM-DD" value={draft.date} onChangeText={value => update('date', value)} /><Field grid label="Hora de inicio *" inputType="time" placeholder="HH:MM" value={draft.time} onChangeText={value => update('time', value)} /></View>
          <Text style={themeStyle(s.muted)}>{daySchedule ? `${daySchedule.day}: ${daySchedule.open ? `${daySchedule.from} – ${daySchedule.to}` : 'Cerrado'}` : 'Selecciona una fecha válida.'} · Margen entre citas: {settings.buffer} min</Text>
          <View style={themeStyle(s.controlGroup)}><Text style={themeStyle(s.label)}>Duración</Text><View style={themeStyle(s.chips)}>{[15, 30, 45, 60, 90, 120].map(duration => <Pressable key={duration} accessibilityRole="button" accessibilityState={{ selected: draft.duration === duration }} onPress={() => update('duration', duration)} style={themeStyle([s.chip, draft.duration === duration && s.chipActive])}><Text style={themeStyle([s.chipText, draft.duration === duration && s.activeText])}>{duration} min</Text></Pressable>)}</View>
          </View>
          <View style={themeStyle(s.controlGroup)}><Text style={themeStyle(s.label)}>Estado de la cita</Text><View style={themeStyle(s.chips)}>{(appointment?(['pendiente', 'confirmada', 'completada'] as const):(['pendiente', 'confirmada'] as const)).map(key => <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: draft.status === key }} onPress={() => update('status', key)} style={themeStyle([s.chip, draft.status === key && s.chipActive])}><View style={themeStyle([s.dot, { backgroundColor: APPOINTMENT_STATUS[key].dot }])} /><Text style={themeStyle([s.chipText, draft.status === key && s.activeText])}>{APPOINTMENT_STATUS[key].label}</Text></Pressable>)}</View>
          </View>
          <Field maxLength={2000} label="Notas de la cita" placeholder="Indicaciones o información para esta atención" multiline value={draft.notes} onChangeText={value => update('notes', value)} />
        </> : <>
          <View style={themeStyle(s.patientHeading)}><View style={themeStyle(s.avatar)}><Text style={themeStyle(s.avatarText)}>{details.patient.split(' ').filter(Boolean).map(part => part[0]).slice(0, 2).join('')}</Text></View><View style={themeStyle({ flex: 1, gap: 6 })}><Text style={themeStyle(s.patient)}>{details.patient}</Text><Text style={themeStyle(s.muted)}>{details.treatment}</Text></View><View style={themeStyle([s.badge, { backgroundColor: status.tint }])}><View style={themeStyle([s.dot, { backgroundColor: status.dot }])} /><Text style={themeStyle([s.chipText, { color: status.color }])}>{status.label}</Text></View></View>
          <View style={themeStyle(s.summary)}>
            <View style={themeStyle(s.summaryItem)}><Ionicons name="calendar-outline" size={18} color={themeColor(appColor('#6D5DFB', 'text'))} /><View style={themeStyle({ gap: 5 })}><Text style={themeStyle(s.label)}>Fecha</Text><Text style={themeStyle(s.value)}>{new Date(`${details.date}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</Text></View></View>
            <View style={themeStyle(s.summaryItem)}><Ionicons name="time-outline" size={18} color={themeColor(appColor('#6D5DFB', 'text'))} /><View style={themeStyle({ gap: 5 })}><Text style={themeStyle(s.label)}>Horario · {details.duration} min</Text><Text style={themeStyle(s.value)}>{details.time} – {appointmentEnd(details)}</Text></View></View>
            <View style={themeStyle(s.summaryItem)}><Ionicons name="person-outline" size={18} color={themeColor(appColor('#6D5DFB', 'text'))} /><View style={themeStyle({ gap: 5 })}><Text style={themeStyle(s.label)}>Profesional</Text><Text style={themeStyle(s.value)}>{details.dentist}</Text></View></View>
          </View>
          {!!appointmentHoursError(details.date, details.time, details.duration, settings) && <Text style={themeStyle(s.muted)}>Fuera del horario actual de atención.</Text>}
          {!!details.notes && <View style={themeStyle({ gap: 8 })}><Text style={themeStyle(s.sectionTitle)}>Notas</Text><Text style={themeStyle(s.notes)}>{details.notes}</Text></View>}
          {details.servicePriceCents !== undefined && details.serviceCurrency && <View style={themeStyle({ gap: 8 })}><Text style={themeStyle(s.sectionTitle)}>Precio de referencia</Text><Text style={themeStyle(s.notes)}>{serviceMoney(details.servicePriceCents, details.serviceCurrency)} · Sin cobro</Text></View>}
          {!!details.cancellationReason && <View style={themeStyle(s.cancelNotice)}><Text style={themeStyle(s.error)}>Motivo de cancelación</Text><Text style={themeStyle(s.notes)}>{details.cancellationReason}</Text></View>}
          {mode === 'cancel' && <><View style={themeStyle(s.cancelNotice)}><Text style={themeStyle(s.notes)}>Se liberará el horario y se conservará la cita.</Text></View><Field maxLength={1000} autoFocus label="Motivo de cancelación *" placeholder="Indica por qué se cancela la cita" multiline value={reason} onChangeText={value => { setReason(value); setError(''); }} /></>}
        </>}
      </ScrollView>
      <View style={themeStyle(s.footer)}>
        {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}
        <View style={themeStyle(s.footerRow)}><View style={themeStyle(s.actions)}>
          {mode === 'form' && <><Button disabled={busy||agendaLoading} label="Volver" onPress={() => appointment ? enterMode('detail') : close()} /><Button disabled={busy||agendaLoading} primary label={busy?'Guardando…':appointment ? 'Guardar cambios' : 'Crear cita'} icon="checkmark" onPress={save} /></>}
          {mode === 'detail' && <>{details.status !== 'cancelada' && details.status !== 'completada' && <Button danger label="Cancelar cita" onPress={() => enterMode('cancel')} />}{(details.status !== 'cancelada' && details.status !== 'completada') ? <Button primary label="Editar cita" icon="create-outline" onPress={() => enterMode('form')} /> : <Button label="Cerrar" onPress={close} />}</>}
          {mode === 'cancel' && <><Button disabled={busy||agendaLoading} label="Volver" onPress={() => enterMode('detail')} /><Button disabled={busy||agendaLoading} primary danger label={busy?'Guardando…':'Confirmar cancelación'} onPress={() => { if (reason.trim().length<3||reason.trim().length>1000) { setError('Indica un motivo de entre 3 y 1000 caracteres.'); return; } if (appointment) void perform(()=>onCancel(appointment.id, reason.trim())); }} /></>}
        </View></View>
      </View>
    </View></View>
  </Modal>;
}

function Button({ label, onPress, primary, danger, icon, disabled }: { label: string; onPress: () => void; primary?: boolean; danger?: boolean; icon?: keyof typeof Ionicons.glyphMap; disabled?:boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{disabled:!!disabled}} onPress={onPress} style={themeStyle(({ hovered, pressed }) => [s.button, disabled&&{opacity:.5},primary && { backgroundColor: danger ? appColor('#BE123C', 'surface') : appColor('#6D5DFB', 'surface'), borderColor: 'transparent' }, (hovered || pressed) && { opacity: 0.8 }])}>{icon && <Ionicons name={icon} size={16} color={themeColor(primary ? appColor('#FFFFFF', 'text') : appColor('#71717A', 'text'))} />}<Text style={themeStyle([s.buttonText, danger && { color: appColor('#BE123C', 'text') }, primary && { color: appColor('#FFFFFF', 'text') }])}>{label}</Text></Pressable>;
}

const s = StyleSheet.create({
  formGroup:{gap:12,padding:16,borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:12},controlGroup:{gap:8},inlineHint:{flexDirection:'row',alignItems:'center',gap:7},selectedPatient:{flex:1,fontFamily:'Inter',fontSize:12,fontWeight:'500',color:appColor('#6D5DFB','text')},
  overlay: { flex: 1, backgroundColor: 'rgba(24,24,39,0.35)', padding: 20, justifyContent: 'center', alignItems: 'center' },
  sheet: { width: '100%', maxWidth: 680, maxHeight: '92%', backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 20, overflow: 'hidden' },
  header: { padding: 24, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderBottomWidth: 1, borderBottomColor: appColor('#EDEDF2', 'border') },
  heading: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 12 }, icon: { width: 44, height: 44, backgroundColor: appColor('#EEECFF', 'surface'), borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  title: { fontFamily: 'Inter', fontSize: 22, color: appColor('#18181B', 'text'), fontWeight: '600', letterSpacing: -0.5 }, muted: { fontFamily: 'Inter', fontSize: 12, color: appColor('#71717A', 'text'), lineHeight: 18 },
  close: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: appColor('#F8F9FC', 'surface') }, body: { padding: 24, gap: 16 },
  sectionTitle: { fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: appColor('#18181B', 'text') }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { minHeight: 38, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border') },
  chipActive: { backgroundColor: appColor('#F3F0FF', 'surface'), borderColor: appColor('#BDB5FF', 'border') }, chipText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#52525B', 'text') }, activeText: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 }, divider: { height: 1, backgroundColor: appColor('#EDEDF2', 'surface'), marginVertical: 2 }, dot: { width: 6, height: 6, borderRadius: 3 },
  patientHeading: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12 }, avatar: { width: 46, height: 46, borderRadius: 16, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center' }, avatarText: { fontFamily: 'Inter', fontSize: 15, color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  patient: { fontFamily: 'Inter', fontSize: 20, fontWeight: '600', color: appColor('#18181B', 'text') }, badge: { flexDirection: 'row', gap: 6, alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8 },
  summary: { flexDirection: 'row', flexWrap: 'wrap', padding: 16, backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 12, gap: 20 }, summaryItem: { flexDirection: 'row', gap: 10, alignItems: 'center', flexBasis: 230, flexGrow: 1 }, value: { fontFamily: 'Inter', fontSize: 13, color: appColor('#18181B', 'text') },
  notes: { fontFamily: 'Inter', fontSize: 12, lineHeight: 20, color: appColor('#52525B', 'text') }, cancelNotice: { padding: 14, borderRadius: 10, backgroundColor: appColor('#FFF1F2', 'surface'), gap: 8 },
  footer: { padding: 20, borderTopWidth: 1, borderTopColor: appColor('#EDEDF2', 'border'), gap: 12 }, footerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginLeft: 'auto' },
  demo: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F', 'text'), maxWidth: 190, lineHeight: 16 }, error: { fontFamily: 'Inter', fontSize: 12, color: appColor('#BE123C', 'text'), lineHeight: 18 },
  button: { minHeight: 42, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 9, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, buttonText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#52525B', 'text') },
});
