import { useNativeTheme } from '@/components/native-theme';
import { withMobileStyles } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';
import type { BoardPatient } from './patient-board';
import { todayLocal, validDate, type Profile } from './patient-clinical-sections';
import { useClinicStore } from './clinic-store';
import { patientFullName, validatePatientBasics } from '@/lib/patient-model';
const normalize = (value: string) => value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('es');

export function NewPatientModal({ patients, onClose, onCreate }: {
  patients: BoardPatient[]; onClose: () => void; onCreate: (patient: BoardPatient) => Promise<void>;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { profile: account, canClinical } = useClinicStore();
  const DENTISTS = [{ id: '', name: 'Sin asignar', initials: '—' }, ...(canClinical ? [{ id: account.memberId, name: account.name, initials: account.name.trim().split(/\s+/).map(part => part[0]).slice(0, 2).join('') }] : [])];
  const [name, setName] = useState('');
  const [lastName,setLastName]=useState('');
  const [additional,setAdditional]=useState(false);
  const [profile, setProfile] = useState<Profile>({ document: '', birth: '', phone: '', email: '', emergency: '', reason: '' });
  const [dentist, setDentist] = useState(DENTISTS[0]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [requestKey] = useState(() => 'patient-' + Date.now() + '-' + Math.random().toString(36).slice(2));
  const update = (key: keyof Profile, value: string) => { setProfile(current => ({ ...current, [key]: value })); setError(''); };
  const save = async () => {
    if (pending.current) return;
    const fullName = patientFullName(name,lastName);
    const invalid=validatePatientBasics(name,lastName,profile.phone,profile.email);
    if(invalid){setError(invalid);return;}
    if (profile.document.trim() && patients.some(patient => patient.profile?.document && normalize(patient.profile.document) === normalize(profile.document))) { setError('Este documento de identidad ya está registrado.'); return; }
    if (profile.birth && (!validDate(profile.birth.trim()) || profile.birth.trim() > todayLocal())) { setError('Revisa la fecha de nacimiento. Usa AAAA-MM-DD y una fecha que no sea futura.'); return; }
    if (profile.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) { setError('Introduce un correo electrónico válido.'); return; }
    if (profile.phone.trim() && (!/^[+\d\s().-]+$/.test(profile.phone.trim()) || profile.phone.replace(/\D/g, '').length < 7 || profile.phone.replace(/\D/g, '').length > 15)) { setError('Revisa el teléfono: debe tener entre 7 y 15 dígitos.'); return; }
    const cleanProfile = {...Object.fromEntries(Object.entries(profile).map(([key, value]) => [key, value.trim()])),firstName:name.trim(),lastName:lastName.trim()} as Profile;
    const parts = fullName.split(' ');
    pending.current = true; setBusy(true); setError('');
    try { await onCreate({ requestKey, assignedUserId: dentist.id || undefined, name: fullName, initials: `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toLocaleUpperCase('es'),
      treatment: 'Valoración inicial', lastVisit: 'Sin visitas registradas', nextVisit: 'Sin confirmar',
      dentist: dentist.name, dentistInitials: dentist.initials, status: 'pendiente', profile: cleanProfile }); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo crear el paciente.'); }
    finally { pending.current = false; setBusy(false); }
  };
  return <Modal visible transparent animationType="fade" onRequestClose={() => { if (!pending.current) onClose(); }}>
    <View style={themeStyle(s.overlay)}>
      <View accessibilityViewIsModal style={themeStyle(s.sheet)}>
        <View style={themeStyle(s.header)}>
          <View style={themeStyle(s.headerTitle)}><View style={themeStyle(s.headingIcon)}><Ionicons name="person-add-outline" size={21} color={themeColor(appColor('#6D5DFB', 'text'))} /></View><View style={themeStyle({ flex: 1, gap: 5 })}><Text accessibilityRole="header" style={themeStyle(s.title)}>Nuevo paciente</Text></View></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Cerrar nuevo paciente" disabled={busy} onPress={onClose} style={themeStyle(({ hovered }) => [s.iconButton, hovered && s.hover])}><Ionicons name="close" size={22} color={themeColor(appColor('#71717A', 'text'))} /></Pressable>
        </View>
        <ScrollView style={themeStyle({ flexShrink: 1 })} contentContainerStyle={themeStyle(s.body)} keyboardShouldPersistTaps="handled">
          <View style={themeStyle(s.sectionHeading)}><Text style={themeStyle(s.sectionTitle)}>Datos personales</Text><Text style={themeStyle(s.muted)}>* Campo obligatorio</Text></View>
          <View style={themeStyle(s.grid)}>
            <Field grid autoFocus autoCapitalize="words" autoComplete="given-name" maxLength={120} label="Nombre *" placeholder="Nombre o nombres" value={name} onChangeText={value => { setName(value); setError(''); }} />
            <Field grid autoCapitalize="words" autoComplete="family-name" maxLength={120} label="Apellido *" placeholder="Apellido o apellidos" value={lastName} onChangeText={value => { setLastName(value); setError(''); }} />
            <Field grid keyboardType="phone-pad" autoComplete="tel" maxLength={40} label="Teléfono *" placeholder="Número de contacto" value={profile.phone} onChangeText={value => update('phone', value)} />
            <Field grid maxLength={80} label="CI / documento (opcional)" placeholder="Cédula, DNI o pasaporte" value={profile.document} onChangeText={value => update('document', value)} />
            <Field grid keyboardType="email-address" autoComplete="email" maxLength={254} autoCapitalize="none" autoCorrect={false} label="Correo electrónico (opcional)" placeholder="paciente@correo.com" value={profile.email} onChangeText={value => update('email', value)} />
          </View>
          <Pressable accessibilityRole="button" accessibilityState={{expanded:additional}} onPress={()=>setAdditional(value=>!value)} style={themeStyle(s.sectionHeading)}><Text style={themeStyle(s.sectionTitle)}>Información adicional (opcional)</Text><Ionicons name={additional?'chevron-up':'chevron-down'} size={18} color={themeColor(appColor('#71717A','text'))}/></Pressable>
          {additional&&<>
          <Field label="Fecha de nacimiento (opcional)" inputType="date" maxDate={todayLocal()} placeholder="AAAA-MM-DD" value={profile.birth} onChangeText={value => update('birth', value)} />
          <Field label="Contacto de emergencia o representante" placeholder="Nombre, parentesco y teléfono" value={profile.emergency} onChangeText={value => update('emergency', value)} />
          <View style={themeStyle(s.divider)} />
          <Text style={themeStyle(s.sectionTitle)}>Primera atención</Text>
          <View style={themeStyle({ gap: 8 })}><Text style={themeStyle(s.label)}>Odontólogo responsable</Text><View style={themeStyle(s.dentists)}>{DENTISTS.map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: dentist.id === item.id }} onPress={() => setDentist(item)} style={themeStyle(({ hovered }) => [s.dentist, hovered && s.hover, dentist.id === item.id && s.dentistSelected])}><View style={themeStyle(s.avatar)}><Text style={themeStyle(s.initials)}>{item.initials}</Text></View><Text style={themeStyle([s.dentistName, dentist.id === item.id && { color: appColor('#6D5DFB', 'text') }])}>{item.name}</Text>{dentist.id === item.id && <Ionicons name="checkmark" size={15} color={themeColor(appColor('#6D5DFB', 'text'))} />}</Pressable>)}</View></View>
          {canClinical && <Field label="Motivo de consulta" placeholder="¿Qué necesita el paciente en su primera visita?" multiline value={profile.reason} onChangeText={value => update('reason', value)} />}
          </>}
          <View style={themeStyle(s.notice)}><Ionicons name="time-outline" color={themeColor(appColor('#6D5DFB', 'text'))} size={18} /><Text style={themeStyle(s.noticeText)}>Se añadirá a Pendientes. Programa su cita desde la agenda.</Text></View>
        </ScrollView>
        <View style={themeStyle(s.footer)}>
          {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}
          <View style={themeStyle(s.footerRow)}><View style={themeStyle(s.actions)}>
            <Pressable accessibilityRole="button" disabled={busy} onPress={onClose} style={themeStyle(({ hovered }) => [s.secondary, hovered && s.hover])}><Text style={themeStyle(s.secondaryText)}>Cancelar</Text></Pressable>
            <Pressable accessibilityRole="button" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => void save()} style={themeStyle(({ hovered, pressed }) => [s.primary, (hovered || pressed) && { backgroundColor: appColor('#5C4BF0', 'surface') }])}><Ionicons name="add" size={17} color={themeColor(appColor('#FFFFFF', 'text'))} /><Text style={themeStyle(s.primaryText)}>{busy ? 'Guardando…' : 'Crear paciente'}</Text></Pressable>
          </View></View>
        </View>
      </View>
    </View>
  </Modal>;
}

const baseStyles = StyleSheet.create({
  overlay: { flex: 1, padding: 20, backgroundColor: 'rgba(24,24,39,0.35)', alignItems: 'center', justifyContent: 'center' },
  sheet: { width: '100%', maxWidth: 720, maxHeight: '92%', backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 20, overflow: 'hidden' },
  header: { padding: 24, borderBottomWidth: 1, borderBottomColor: appColor('#EDEDF2', 'border'), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  headingIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter', fontSize: 22, fontWeight: '600', letterSpacing: -0.5, color: appColor('#18181B', 'text') },
  muted: { fontFamily: 'Inter', fontSize: 11, lineHeight: 17, color: appColor('#71717A', 'text') },
  iconButton: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  hover: { backgroundColor: appColor('#F5F4F9', 'surface') },
  body: { padding: 24, gap: 18 },
  sectionHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  sectionTitle: { fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: appColor('#18181B', 'text') },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  divider: { height: 1, backgroundColor: appColor('#EDEDF2', 'surface'), marginVertical: 2 },
  label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') },
  dentists: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  dentist: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 42, paddingHorizontal: 10, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 10 },
  dentistSelected: { borderColor: appColor('#BDB5FF', 'border'), backgroundColor: appColor('#F6F4FF', 'surface') },
  avatar: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#EEECFF', 'surface') },
  initials: { fontFamily: 'Inter', fontSize: 9, color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  dentistName: { fontFamily: 'Inter', fontSize: 11, color: appColor('#52525B', 'text') },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, backgroundColor: appColor('#F6F5FF', 'surface') },
  noticeText: { flex: 1, fontFamily: 'Inter', fontSize: 11, lineHeight: 18, color: appColor('#71717A', 'text') },
  footer: { padding: 20, gap: 12, borderTopWidth: 1, borderTopColor: appColor('#EDEDF2', 'border') },
  footerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  actions: { flexDirection: 'row', gap: 8, marginLeft: 'auto' },
  demo: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F', 'text'), maxWidth: 230, lineHeight: 16 },
  secondary: { minHeight: 42, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 9, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border') },
  secondaryText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#52525B', 'text') },
  primary: { minHeight: 42, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, borderRadius: 9, backgroundColor: appColor('#6D5DFB', 'surface') },
  primaryText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '600', color: appColor('#FFFFFF', 'text') },
  error: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#BE123C', 'text') },
});

const s = withMobileStyles(baseStyles, {
  overlay: { padding: 10 }, sheet: { maxHeight: '94%', borderRadius: 22 }, header: { padding: 16, gap: 10 }, title: { fontSize: 19 }, headingIcon: { width: 38, height: 38, borderRadius: 13 }, iconButton: { width: 44, height: 44, borderRadius: 14 }, body: { padding: 16, gap: 16 }, grid: { gap: 12 }, footer: { paddingHorizontal: 16, paddingVertical: 12 }, footerRow: { flexWrap: 'wrap', gap: 10 }, primary: { minHeight: 44, borderRadius: 12 }, secondary: { minHeight: 44, borderRadius: 12 }, primaryText: { fontSize: 12 }, secondaryText: { fontSize: 12 }, sectionTitle: { fontSize: 14 }, muted: { fontSize: 11, lineHeight: 17 },
});
