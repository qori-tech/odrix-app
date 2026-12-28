import { NATIVE_AUTH_BASE } from '@/lib/native-account-link-model';
import { requireNativeAccountBuild } from '@/lib/native-account-session';
import type { User } from '@supabase/supabase-js';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AuthLoading, useAuth } from './auth-provider';
import { authErrorMessage } from '@/lib/auth-model';
import { emailRetrySeconds, normalizeEmail, pendingEmail, requestEmailChange, resendEmailChange, validateEmailChange } from '@/lib/email-change';
import { getSupabase } from '@/lib/supabase';

export function EmailChangeScreen({ confirmation = false }: { confirmation?: boolean }) {
  const { session, loading, recovery } = useAuth();
  const params = useLocalSearchParams<{ error?: string; error_code?: string }>();
  if (loading) return <AuthLoading />;
  if (recovery) return <Redirect href="/restablecer-clave" />;
  if (!session && !confirmation) return <Redirect href="/" />;
  return <EmailChangeForm key={session?.user.id ?? 'anonymous'} userId={session?.user.id} confirmation={confirmation} linkError={!!params.error || !!params.error_code} />;
}

function EmailChangeForm({ userId, confirmation, linkError }: { userId?: string; confirmation: boolean; linkError: boolean }) {
  const { refreshUser } = useAuth();
  const [user, setUser] = useState<User | null>(null);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const lock = useRef(false);
  const mounted = useRef(false);
  const pending = user ? pendingEmail(user) : '';
  const applyUser = useCallback((value: User) => {
    if (value.id !== userId) throw { code: 'session_not_found' };
    if (mounted.current) { setUser(value); setCooldown(pendingEmail(value) ? emailRetrySeconds(value.email_change_sent_at) : 0); }
  }, [userId]);
  const checkStatus = useCallback(async () => {
    if (!userId || lock.current) return;
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try { applyUser(await refreshUser()); }
    catch (failure) { if (mounted.current) setError(authErrorMessage(failure)); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  }, [userId, refreshUser, applyUser]);
  useEffect(() => { mounted.current = true; void checkStatus(); return () => { mounted.current = false; }; }, [checkStatus]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const send = async (resend = false) => {
    if (lock.current || !user || !userId || cooldown) return;
    if (!resend) { const invalid = validateEmailChange(email, user.email ?? ''); if (invalid) { setError(invalid); return; } }
    lock.current = true; setBusy(true); setError(''); setNotice('');
    try {
      if (Platform.OS !== 'web') requireNativeAccountBuild();
        const base = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : NATIVE_AUTH_BASE;
      if (!base) { setError('Configura la URL web de la aplicación para confirmar el correo.'); return; }
      if (resend) await resendEmailChange(getSupabase().auth, userId, base);
      else await requestEmailChange(getSupabase().auth, userId, email, base);
      // A successful request is not proof that the email was changed. Read Auth.
      if (mounted.current) { setNotice('Solicitud enviada. Revisa los enlaces de confirmación en tus buzones.'); setCooldown(60); }
      applyUser(await refreshUser());
      if (mounted.current) setCooldown(60);
    } catch (failure) { if (mounted.current) setError(authErrorMessage(failure)); }
    finally { lock.current = false; if (mounted.current) setBusy(false); }
  };

  return <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
    <View style={s.form}>
      <Text accessibilityRole="header" style={s.title}>{confirmation ? 'Confirma tu correo' : 'Cambia tu correo'}</Text>
      <Text style={s.subtitle}>{confirmation ? 'Consulta el estado de tu correo de acceso.' : 'El correo actual sigue activo mientras se confirma el cambio.'}</Text>
      {linkError && <Text accessibilityRole="alert" style={s.error}>El enlace no se pudo validar o ha vencido. Revisa el estado antes de solicitar otro.</Text>}
      {!userId && <>
        <Text style={s.subtitle}>Completa las confirmaciones recibidas. Abre los enlaces en el mismo navegador donde solicitaste el cambio e inicia sesión para consultar el resultado.</Text>
        <Action label="Ir al login" onPress={() => router.replace('/')} primary />
      </>}
      {userId && <>
        {user && <View style={s.status}>
          <Text style={s.label}>Correo de acceso actual</Text><Text selectable style={s.email}>{user.email || 'Sin correo de acceso'}</Text>
          {!!pending && <><View style={s.divider} /><Text style={s.label}>Pendiente de confirmación</Text><Text selectable style={s.email}>{pending}</Text><Text style={s.subtitle}>Supabase puede pedir confirmar en el correo actual y en el nuevo.</Text></>}
        </View>}
        {!confirmation && user && <>
          <Text style={s.label}>Nuevo correo electrónico</Text>
          <TextInput accessibilityLabel="Nuevo correo electrónico" autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" value={email} onChangeText={value => { setEmail(value); setError(''); setNotice(''); }} editable={!busy} maxLength={254} placeholder="nuevo@correo.com" placeholderTextColor="#92929F" style={s.input} onSubmitEditing={() => void send()} />
          <Action label={busy ? 'Espera…' : 'Enviar confirmación'} onPress={() => void send()} disabled={busy || cooldown > 0 || (!!pending && normalizeEmail(email) === normalizeEmail(pending))} primary />
        </>}
        {!!pending && <Action label={cooldown ? `Reenviar confirmación (${cooldown} s)` : 'Reenviar confirmación'} onPress={() => void send(true)} disabled={busy || cooldown > 0} />}
        {!!notice && <Text role="status" accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        <Action label={busy ? 'Consultando…' : 'Comprobar estado'} onPress={() => void checkStatus()} disabled={busy} />
        {confirmation && <Action label="Cambiar correo de acceso" onPress={() => router.replace('/cambiar-correo')} disabled={busy} />}
        <Action label="Volver a mi cuenta" onPress={() => router.replace('/cuenta')} disabled={busy} />
      </>}
    </View>
  </ScrollView>;
}
function Action({ label, onPress, disabled = false, primary = false }: { label: string; onPress: () => void; disabled?: boolean; primary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.action, primary && s.primary, (disabled || pressed) && { opacity: 0.6 }]}><Text style={primary ? s.primaryText : s.link}>{label}</Text></Pressable>;
}
const s = StyleSheet.create({
  page: { flexGrow: 1, padding: 24, backgroundColor: '#F8F9FC', justifyContent: 'center' }, form: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingVertical: 24, gap: 16 },
  title: { fontSize: 28, fontWeight: '600', color: '#18181B', letterSpacing: -0.8 }, subtitle: { fontSize: 14, lineHeight: 22, color: '#71717A' },
  status: { padding: 20, gap: 8, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: '#E4E4E7' }, label: { fontSize: 13, color: '#71717A' }, email: { fontSize: 15, color: '#18181B' }, divider: { height: 1, backgroundColor: '#E4E4E7', marginVertical: 8 },
  input: { minHeight: 50, paddingHorizontal: 14, backgroundColor: '#FFFFFF', borderRadius: 10, borderWidth: 1, borderColor: '#D4D4D8', color: '#18181B', fontSize: 14 },
  action: { minHeight: 46, alignItems: 'center', justifyContent: 'center', padding: 12, borderRadius: 10 }, primary: { backgroundColor: '#6D5DFB' }, primaryText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 }, link: { color: '#5C4BF0', fontSize: 13 }, error: { color: '#BE123C', fontSize: 13, lineHeight: 20 }, notice: { color: '#15803D', fontSize: 13, lineHeight: 20 },
});
