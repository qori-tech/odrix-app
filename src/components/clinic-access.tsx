import type { User } from '@supabase/supabase-js';
import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { completeClinicOnboarding, getClinicAccess, listMyClinics, type StoredClinic, type StoredMembership, type StoredRole } from '@/lib/clinic-repository';
import { appColor } from './app-colors';
import { detectDeviceTimezone } from '@/lib/device-timezone';
import { SignOutButton } from './sign-out-button';
import { ClinicOnboardingForm } from './clinic-onboarding-form';
import { onboardingError, validateOnboarding, type OnboardingDraft } from '@/lib/clinic-onboarding-model';

type ClinicAccess = { clinic: StoredClinic; roles: StoredRole[]; memberships: StoredMembership[] };
const Context = createContext<ClinicAccess | null>(null);
export function useActiveClinic() {
  const value = useContext(Context);
  if (!value) throw new Error('Clinic access is not ready.');
  return value;
}

/** Mounted with a user-ID key by AppLayout. Never falls back to demo access on error. */
export function ClinicAccessGate({ user, children }: { user: User; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 900;
  const [clinics, setClinics] = useState<StoredClinic[] | null>(null);
  const [access, setAccess] = useState<ClinicAccess | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const lock = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    lock.current = true;
    void (async () => {
      try {
        const visible = await listMyClinics();
        if (current !== generation.current) return;
        setClinics(visible);
        if (visible.length === 1) {
          const permissions = await getClinicAccess(visible[0].id);
          if (current !== generation.current) return;
          setAccess({ clinic: visible[0], ...permissions });
        }
      } catch { if (current === generation.current) setError('No se pudo cargar tu clínica. Revisa tu conexión e inténtalo de nuevo.'); }
      finally { if (current === generation.current) { lock.current = false; setBusy(false); } }
    })();
    return () => { generation.current += 1; };
  }, [attempt]);

  const open = async (clinic: StoredClinic) => {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError('');
    const current = generation.current;
    try {
      const permissions = await getClinicAccess(clinic.id);
      if (current === generation.current) setAccess({ clinic, ...permissions });
    } catch { if (current === generation.current) setError('No se pudo abrir la clínica. Inténtalo de nuevo.'); }
    finally { if (current === generation.current) { lock.current = false; setBusy(false); } }
  };
  const create = async (draft: OnboardingDraft) => {
    if (lock.current) return;
    const invalid = validateOnboarding(draft);
    if (invalid) { setError(invalid); return; }
    const timezone = detectDeviceTimezone();
    if (!timezone) { setError('No se pudo detectar la zona horaria. Revisa la fecha y hora automáticas de tu dispositivo y vuelve a intentarlo.'); return; }
    lock.current = true; setBusy(true); setError('');
    const current = generation.current;
    try {
      const id = await completeClinicOnboarding(draft, timezone);
      const visible = await listMyClinics();
      const created = visible.find(item => item.id === id);
      if (!created) throw new Error('Clinic not visible');
      const permissions = await getClinicAccess(id);
      if (current !== generation.current) return;
      setClinics(visible); setAccess({ clinic: created, ...permissions });
    } catch (failure) {
      if (current === generation.current) setError(onboardingError(failure));
    } finally { if (current === generation.current) { lock.current = false; setBusy(false); } }
  };

  if (access) return <Context.Provider value={access}>{children}</Context.Provider>;
  const initialLoading = busy && clinics === null;
  return <ScrollView style={s.page} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View style={[s.card, wide && clinics?.length === 0 && s.cardWide]}>
      <View style={[s.header, wide && s.headerWide]}><View style={[s.mark, wide && s.markWide]}><Ionicons name="business-outline" size={25} color="#FFFFFF" /></View>
      <View style={[s.headerCopy, wide && s.headerCopyWide]}><Text style={s.title}>{initialLoading ? 'Preparando tu espacio' : clinics?.length ? 'Elige tu clínica' : clinics ? 'Crea tu clínica' : 'Tu espacio de trabajo'}</Text>
      <Text style={s.subtitle}>{initialLoading ? 'Consultando tu acceso…' : clinics?.length ? 'Continúa en uno de tus espacios.' : 'Un espacio para organizar tu equipo y tu atención.'}</Text>
      <Text numberOfLines={1} style={s.account}>{user.email}</Text></View></View>
      {busy && <ActivityIndicator accessibilityLabel="Cargando clínica" color="#6D5DFB" />}
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
      {clinics?.length === 0 && <ClinicOnboardingForm user={user} busy={busy} onSubmit={create} />}
      {!!clinics?.length && <View style={s.form}>{clinics.map(clinic => <Pressable key={clinic.id} accessibilityRole="button" accessibilityLabel={`Abrir ${clinic.name}`} disabled={busy} onPress={() => void open(clinic)} style={({ hovered }) => [s.choice, hovered && s.choiceHover, busy && { opacity: .55 }]}><Ionicons name="business-outline" size={19} color={appColor('#6D5DFB')} /><Text style={s.choiceName}>{clinic.name}</Text><Ionicons name="chevron-forward" size={17} color={appColor('#71717A')} /></Pressable>)}</View>}
      {!!error && <Pressable accessibilityRole="button" disabled={busy} onPress={() => { setBusy(true); setError(''); setAccess(null); setAttempt(value => value + 1); }} style={s.retry}><Text style={s.retryText}>Volver a cargar</Text></Pressable>}
      <View style={s.footer}><SignOutButton /></View>
    </View>
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: appColor('#F8F9FC', 'surface') }, content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 480, padding: 30, gap: 16, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 24, backgroundColor: appColor('#FFFFFF', 'surface') },
  cardWide: { maxWidth: 880, padding: 32 }, header: { gap: 16 }, headerWide: { flexDirection: 'row', alignItems: 'center', gap: 20 }, headerCopy: { gap: 12 }, headerCopyWide: { flex: 1, gap: 7 }, markWide: { marginBottom: 0 },
  mark: { width: 50, height: 50, borderRadius: 14, backgroundColor: '#6D5DFB', alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  title: { fontFamily: 'Inter', fontSize: 26, fontWeight: '600', color: appColor('#18181B') }, subtitle: { fontFamily: 'Inter', fontSize: 14, lineHeight: 22, color: appColor('#71717A') }, account: { fontFamily: 'Inter', fontSize: 12, color: appColor('#92929F') },
  form: { gap: 20, marginTop: 8 }, field: { gap: 8 }, label: { fontFamily: 'Inter', fontSize: 13, fontWeight: '500', color: appColor('#18181B') },
  input: { minHeight: 48, borderWidth: 1, borderColor: appColor('#D4D4D8', 'border'), borderRadius: 10, paddingHorizontal: 13, paddingVertical: 12, fontFamily: 'Inter', fontSize: 14, color: appColor('#18181B') }, hint: { fontFamily: 'Inter', fontSize: 11, lineHeight: 17, color: appColor('#71717A') },
  primary: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, borderRadius: 10, backgroundColor: '#6D5DFB', paddingHorizontal: 16 }, primaryText: { fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  error: { fontFamily: 'Inter', fontSize: 12, lineHeight: 20, color: appColor('#BE123C') }, retry: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, retryText: { fontFamily: 'Inter', fontSize: 13, color: appColor('#6D5DFB') },
  choice: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border') }, choiceHover: { backgroundColor: appColor('#EEECFF', 'surface') }, choiceName: { flex: 1, fontFamily: 'Inter', fontSize: 14, fontWeight: '500', color: appColor('#18181B') }, footer: { borderTopWidth: 1, borderTopColor: appColor('#E4E4E7', 'border'), paddingTop: 12, marginTop: 6 },
});
