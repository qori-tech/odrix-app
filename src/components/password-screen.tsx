import { NATIVE_AUTH_BASE } from '@/lib/native-account-link-model';
import { requireNativeAccountBuild } from '@/lib/native-account-session';
import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AuthLoading, useAuth } from './auth-provider';
import { authErrorMessage } from '@/lib/auth-model';
import { RECOVERY_SENT, validateNewPassword, validateRecoveryEmail } from '@/lib/password-model';
import { requestPasswordCode, requestPasswordReset, savePassword } from '@/lib/password-service';
import { getSupabase } from '@/lib/supabase';

export function PasswordScreen({ mode }: { mode: 'request' | 'reset' | 'change' }) {
  const { session, loading, recovery, finishRecovery, signOut } = useAuth();
  const params = useLocalSearchParams<{ error?: string; error_code?: string }>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [current, setCurrent] = useState('');
  const [nonce, setNonce] = useState('');
  const [needsCode, setNeedsCode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const pending = useRef(false);
  const request = mode === 'request';
  const invalidLink = mode === 'reset' && (!session || !recovery || !!params.error || !!params.error_code);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = async () => {
    if (pending.current || (request && cooldown > 0) || invalidLink) return;
    const invalid = request ? validateRecoveryEmail(email) : validateNewPassword(password, confirmation, mode === 'change' ? current : undefined);
    if (invalid) { setError(invalid); return; }
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try {
      const auth = getSupabase().auth;
      if (request) {
        if (Platform.OS !== 'web') requireNativeAccountBuild();
        const base = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : NATIVE_AUTH_BASE;
        if (!base) { setError('La recuperación móvil necesita configurar la URL web de la aplicación.'); return; }
        await requestPasswordReset(auth, email, base);
        setNotice(RECOVERY_SENT); setCooldown(60);
      } else {
        await savePassword(auth, password, confirmation, { ...(mode === 'change' ? { current } : {}), nonce });
        setPassword(''); setConfirmation(''); setCurrent(''); setNonce('');
        setSuccess(true); await finishRecovery();
      }
    } catch (failure) {
      const code = failure && typeof failure === 'object' && 'code' in failure ? failure.code : '';
      if (code === 'reauthentication_needed' || code === 'reauthentication_not_valid') setNeedsCode(true);
      setError(authErrorMessage(failure));
    } finally { pending.current = false; setBusy(false); }
  };
  const sendCode = async () => {
    if (pending.current || cooldown) return;
    pending.current = true; setBusy(true); setError(''); setNotice('');
    try { await requestPasswordCode(getSupabase().auth); setNotice('Revisa el código de confirmación en tu correo o teléfono de acceso.'); setCooldown(60); }
    catch (failure) { setError(authErrorMessage(failure)); }
    finally { pending.current = false; setBusy(false); }
  };
  const leave = async () => {
    if (pending.current) return;
    if (mode === 'reset' && !success && session) {
      pending.current = true; setBusy(true);
      try { await signOut(); router.replace('/'); }
      catch (failure) { setError(authErrorMessage(failure)); }
      finally { pending.current = false; setBusy(false); }
    } else router.replace(session ? '/cuenta' : '/');
  };

  if (loading) return <AuthLoading />;
  if (mode === 'change' && !session) return <Redirect href="/" />;
  if (mode === 'change' && recovery) return <Redirect href="/restablecer-clave" />;
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.scroll}>
      <View style={s.card}>
        <Text accessibilityRole="header" style={s.title}>{success ? 'Contraseña actualizada' : request ? 'Recupera tu acceso' : mode === 'change' ? 'Cambia tu contraseña' : 'Tu nueva contraseña'}</Text>
        <Text style={s.subtitle}>{success ? 'Usa tu nueva contraseña la próxima vez que inicies sesión.' : request ? 'Te enviaremos un enlace a tu correo.' : invalidLink ? Platform.OS === 'web' ? 'El enlace no está disponible o ha vencido. Solicita otro y ábrelo en el mismo navegador donde lo pediste.' : 'El enlace no está disponible o ha vencido. Solicita otro desde esta app.' : 'Usa al menos 8 caracteres. No compartas tu contraseña.'}</Text>
        {!success && !invalidLink && <>
          {request ? <Input label="Correo electrónico" value={email} onChange={setEmail} disabled={busy} email onSubmit={() => void submit()} /> : <>
            {mode === 'change' && <Input label="Contraseña actual" value={current} onChange={setCurrent} disabled={busy} secret current />}
            <Input label="Nueva contraseña" value={password} onChange={setPassword} disabled={busy} secret />
            <Input label="Confirmar nueva contraseña" value={confirmation} onChange={setConfirmation} disabled={busy} secret onSubmit={() => void submit()} />
            {needsCode && <>
              <Input label="Código de confirmación" value={nonce} onChange={setNonce} disabled={busy} />
              <Action label={cooldown ? `Solicitar código (${cooldown} s)` : 'Solicitar código'} onPress={() => void sendCode()} disabled={busy || cooldown > 0} />
            </>}
          </>}
          <Action primary label={busy ? 'Espera…' : request ? cooldown ? `Reenviar enlace (${cooldown} s)` : 'Enviar enlace' : 'Guardar contraseña'} onPress={() => void submit()} disabled={busy || (request && cooldown > 0)} />
        </>}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {!!notice && <Text role="status" accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>}
        {invalidLink && !success && <Action primary label="Solicitar otro enlace" onPress={() => router.replace('/recuperar-clave')} disabled={busy} />}
        <Action label={success ? 'Continuar' : mode === 'reset' && session ? 'Cancelar y cerrar sesión' : session ? 'Volver a mi cuenta' : 'Volver al login'} onPress={() => void leave()} disabled={busy} />
      </View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

function Input({ label, value, onChange, disabled, secret = false, current = false, email = false, onSubmit }: { label: string; value: string; onChange: (value: string) => void; disabled: boolean; secret?: boolean; current?: boolean; email?: boolean; onSubmit?: () => void }) {
  const [show, setShow] = useState(false);
  return <View style={s.field}><Text style={s.label}>{label}</Text><View style={s.inputWrap}>
    <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} editable={!disabled} secureTextEntry={secret && !show} autoCapitalize="none" autoCorrect={false} autoComplete={email ? 'email' : secret ? current ? 'current-password' : 'new-password' : 'one-time-code'} keyboardType={email ? 'email-address' : 'default'} maxLength={secret ? 128 : email ? 254 : 32} onSubmitEditing={onSubmit} style={[s.input, secret && { paddingRight: 76 }]} />
    {secret && <Pressable accessibilityRole="button" accessibilityLabel={`${show ? 'Ocultar' : 'Mostrar'} ${label.toLowerCase()}`} disabled={disabled} onPress={() => setShow(value => !value)} style={s.show}><Text style={s.link}>{show ? 'Ocultar' : 'Mostrar'}</Text></Pressable>}
  </View></View>;
}
function Action({ label, onPress, disabled, primary = false }: { label: string; onPress: () => void; disabled: boolean; primary?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.action, primary && s.primary, (pressed || disabled) && { opacity: 0.6 }]}><Text style={primary ? s.primaryText : s.link}>{label}</Text></Pressable>;
}
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F8F9FC' }, scroll: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 18, paddingVertical: 24 },
  title: { fontSize: 28, fontWeight: '600', letterSpacing: -0.8, color: '#18181B' },
  subtitle: { fontSize: 14, lineHeight: 22, color: '#71717A', marginBottom: 8 }, field: { gap: 8 }, label: { fontSize: 13, color: '#18181B' },
  inputWrap: { justifyContent: 'center' }, input: { minHeight: 50, paddingHorizontal: 14, borderWidth: 1, borderColor: '#D4D4D8', borderRadius: 10, backgroundColor: '#FFFFFF', fontSize: 14, color: '#18181B' },
  show: { position: 'absolute', right: 8, minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  action: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 10 }, primary: { backgroundColor: '#6D5DFB' }, primaryText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' }, link: { fontSize: 13, color: '#5C4BF0' },
  error: { fontSize: 13, lineHeight: 20, color: '#BE123C' }, notice: { fontSize: 13, lineHeight: 20, color: '#15803D' },
});
