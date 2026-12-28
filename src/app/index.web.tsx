import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';

import '@/global.css';
import { LoginStoryCards } from '@/components/login-story-cards';
import { AuthLoading, useAuth } from '@/components/auth-provider';
import { authErrorMessage, validateAuthForm } from '@/lib/auth-model';
import { getSupabase } from '@/lib/supabase';
import { resendSignupConfirmation } from '@/lib/signup-confirmation';

const palette = {
  canvas: '#FFFFFF', panel: '#F8F9FC', ink: '#18181B', muted: '#71717A',
  primary: '#6D5DFB', primaryPressed: '#5C4BF0', border: '#D4D4D8',
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 48 48" focusable="false">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6C44.4 38.02 46.98 31.87 46.98 24.55Z" />
      <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.87 23.87 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.15 1.45-4.92 2.3-8.18 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
    </svg>
  );
}

export default function LoginPage() {
  const { session, loading, recovery, error: sessionError, signIn, signInGoogle, signUp } = useAuth();
  const { width } = useWindowDimensions();
  const compact = width < 800;
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const emailInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInput = useRef<ComponentRef<typeof TextInput>>(null);
  const pending = useRef(false);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [confirmationHelp, setConfirmationHelp] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  useEffect(() => {
    if (!resendCooldown) return;
    const timer = setTimeout(() => setResendCooldown(value => Math.max(0, value - 1)), 1000);
    return () => clearTimeout(timer);
  }, [resendCooldown]);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [notice, setNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  useEffect(() => {
    const resume = (event: PageTransitionEvent) => { if (event.persisted) { pending.current = false; setBusy(false); } };
    window.addEventListener('pageshow', resume);
    return () => window.removeEventListener('pageshow', resume);
  }, []);

  const submit = async () => {
    if (pending.current) return;
    setSuccess(false);
    const invalid = validateAuthForm(mode, email, password, confirmation);
    if (invalid) { setNotice(invalid); return; }
    pending.current = true; setBusy(true); setNotice('');
    try {
      if (mode === 'signin') await signIn(email, password, remember);
      else {
        const needsConfirmation = await signUp(email, password, remember);
        if (needsConfirmation) {
          setMode('signin'); setPassword(''); setConfirmation(''); setSuccess(true); setConfirmationHelp(true); setResendCooldown(60);
          setNotice('Si tu registro está pendiente, recibirás un enlace de confirmación. Revisa también Spam.');
        }
      }
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'email_not_confirmed') setConfirmationHelp(true);
      setNotice(authErrorMessage(error));
    }
    finally { pending.current = false; setBusy(false); }
  };
  const switchMode = () => { if (busy) return; setMode(current => current === 'signin' ? 'signup' : 'signin'); setPassword(''); setConfirmation(''); setNotice(''); setSuccess(false); setConfirmationHelp(false); setShowPassword(false); };
  const resendConfirmation = async () => {
    if (pending.current || resendCooldown) return;
    pending.current = true; setBusy(true); setSuccess(false); setNotice('');
    try {
      await resendSignupConfirmation(getSupabase().auth, email, window.location.origin);
      setSuccess(true); setResendCooldown(60);
      setNotice('Si tu registro sigue pendiente, recibirás otro enlace. Revisa tu bandeja y Spam.');
    } catch (error) { setNotice(authErrorMessage(error)); }
    finally { pending.current = false; setBusy(false); }
  };
  const google = async () => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setNotice(''); setSuccess(false);
    try { await signInGoogle(remember); }
    catch (failure) { setNotice(authErrorMessage(failure)); pending.current = false; setBusy(false); }
  };
  if (loading) return <AuthLoading />;
  if (session && recovery) return <Redirect href="/restablecer-clave" />;
  if (session) return <Redirect href="/dashboard" />;

  return (
    <div className="login-page" style={{ height: '100dvh', overflowY: 'auto', backgroundColor: palette.canvas }}>
      <View style={styles.layout}>
        <View style={[styles.panel, compact && styles.panelCompact]}>

          <View style={styles.formArea}>
            <View style={styles.intro}>
              <Text role="heading" style={[styles.heading, compact && styles.headingCompact]}>{mode === 'signin' ? 'Comienza aquí' : 'Crea tu cuenta'}</Text>
              <Text style={styles.subheading}>{mode === 'signin' ? 'Todo listo para tu próximo paso.' : 'Tu negocio, mejor organizado.'}</Text>
            </View>

            <View style={styles.fields}>
              <View style={styles.field}>
                <Text nativeID="email-label" style={styles.label}>Correo electrónico</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons color={palette.muted} name="mail-outline" size={18} style={styles.inputIconLeft} />
                  <TextInput
                    ref={emailInput} editable={!busy}
                    accessibilityLabel="Correo electrónico" aria-labelledby="email-label"
                    autoCapitalize="none" autoComplete="email" autoCorrect={false} keyboardType="email-address"
                    onBlur={() => setFocusedField(null)} onFocus={() => setFocusedField('email')}
                    onChangeText={(value) => { setEmail(value); setNotice(''); setConfirmationHelp(false); setSuccess(false); }}
                    onSubmitEditing={() => passwordInput.current?.focus()} returnKeyType="next"
                    placeholder="tu@correo.com" placeholderTextColor={palette.muted}
                    style={[styles.input, focusedField === 'email' && styles.inputFocused]} value={email}
                  />
                </View>
              </View>
              <View style={styles.field}>
                <Text nativeID="password-label" style={styles.label}>Contraseña</Text>
                <View style={styles.inputWrapper}>
                  <Ionicons color={palette.muted} name="lock-closed-outline" size={18} style={styles.inputIconLeft} />
                  <TextInput
                    editable={!busy}
                    ref={passwordInput} accessibilityLabel="Contraseña" aria-labelledby="password-label"
                    autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} autoCapitalize="none" autoCorrect={false}
                    onBlur={() => setFocusedField(null)} onFocus={() => setFocusedField('password')}
                    onChangeText={(value) => { setPassword(value); setNotice(''); }}
                    onSubmitEditing={() => mode === 'signup' ? confirmationInput.current?.focus() : void submit()} returnKeyType={mode === 'signup' ? 'next' : 'go'} placeholder={mode === 'signup' ? 'Al menos 8 caracteres' : 'Introduce tu contraseña'}
                    placeholderTextColor={palette.muted} secureTextEntry={!showPassword}
                    style={[styles.input, styles.passwordInput, focusedField === 'password' && styles.inputFocused]}
                    value={password}
                  />
                  <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    onPress={() => setShowPassword(!showPassword)} style={styles.inputIconRight}>
                    <Ionicons color={palette.muted} name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={19} />
                  </Pressable>
                </View>
              </View>
              {mode === 'signup' && <View style={styles.field}><Text style={styles.label}>Confirmar contraseña</Text><View style={styles.inputWrapper}><Ionicons color={palette.muted} name="lock-closed-outline" size={18} style={styles.inputIconLeft} /><TextInput ref={confirmationInput} accessibilityLabel="Confirmar contraseña" autoComplete="new-password" autoCapitalize="none" autoCorrect={false} editable={!busy} value={confirmation} onChangeText={value => { setConfirmation(value); setNotice(''); }} secureTextEntry={!showPassword} placeholder="Repite tu contraseña" placeholderTextColor={palette.muted} style={styles.input} onSubmitEditing={() => void submit()} returnKeyType="go" /></View></View>}
            </View>

            <View style={styles.options}>
              <Pressable accessibilityRole="checkbox" accessibilityLabel="Recordarme" aria-checked={remember} disabled={busy} accessibilityState={{ checked: remember, disabled: busy }} onPress={() => setRemember(!remember)} style={styles.remember}>
                <View style={[styles.checkbox, remember && styles.checkboxSelected]}>
                  {remember && <Ionicons color="#FFFFFF" name="checkmark" size={13} />}
                </View>
                <Text style={styles.smallText}>Recordarme</Text>
              </Pressable>
              {mode === 'signin' && <Pressable nativeID="login-forgot" accessibilityRole="button" disabled={busy} onPress={() => router.push('/recuperar-clave')} style={styles.textButton}>
                <Text style={styles.link}>¿Olvidaste tu contraseña?</Text>
              </Pressable>}
            </View>

            <View style={styles.actions}>
              <Pressable nativeID="login-submit" accessibilityRole="button" disabled={busy} accessibilityState={{ disabled: busy, busy }} onPress={() => void submit()} style={({ pressed }) => [styles.button, styles.submit, pressed && styles.submitPressed, busy && { opacity: 0.65 }]}>
                <Text style={styles.submitText}>{busy ? mode === 'signup' ? 'Creando cuenta…' : 'Entrando…' : mode === 'signup' ? 'Crear cuenta' : 'Iniciar sesión'}</Text>
                <Ionicons color="#FFFFFF" name="arrow-forward" size={18} />
              </Pressable>
              {mode === 'signin' && <><View style={styles.separator}><View style={styles.rule} /><Text style={styles.separatorText}>o</Text><View style={styles.rule} /></View>
              <Pressable nativeID="login-google" accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy} onPress={() => void google()}
                style={({ pressed }) => [styles.button, styles.googleButton, pressed && styles.googlePressed]}>
                <GoogleMark />
                <Text style={styles.googleText}>Continuar con Google</Text>
              </Pressable></>}
            </View>
            <View style={styles.noticeArea}>
              <Text accessibilityLiveRegion="polite" role={success ? 'status' : 'alert'} style={[styles.notice, { color: success ? '#15803D' : '#BE3948' }]}>{notice || sessionError}</Text>
            </View>
          {confirmationHelp && <Pressable accessibilityRole="button" disabled={busy || resendCooldown > 0} accessibilityState={{ disabled: busy || resendCooldown > 0 }} onPress={() => void resendConfirmation()} style={styles.textButton}><Text style={[styles.link, (busy || resendCooldown > 0) && { opacity: 0.55 }]}>{resendCooldown ? `Reenviar confirmación (${resendCooldown} s)` : 'Reenviar confirmación'}</Text></Pressable>}
          <View style={styles.footer}>
            <Text style={styles.smallText}>{mode === 'signup' ? '¿Ya tienes una cuenta?' : '¿Aún no tienes una cuenta?'}</Text>
            <Pressable nativeID="login-register" accessibilityRole="button" disabled={busy} onPress={switchMode} style={styles.textButton}>
              <Text style={styles.link}>{mode === 'signup' ? 'Iniciar sesión' : 'Crear cuenta'}</Text>
            </Pressable>
          </View>
          </View>
        </View>
        {!compact && <LoginStoryCards onExplore={() => { setNotice('Inicia sesión o crea una cuenta para entrar al dashboard.'); emailInput.current?.focus(); }} />}
      </View>
    </div>
  );
}

const styles = StyleSheet.create({
  layout: { flexDirection: 'row', minHeight: '100%' },
  panel: { backgroundColor: palette.panel, width: '43%', borderTopRightRadius: 56, borderBottomRightRadius: 56, paddingHorizontal: '6%', paddingVertical: 32, justifyContent: 'center', zIndex: 1 },
  panelCompact: { width: '100%', borderTopRightRadius: 0, borderBottomRightRadius: 0, paddingHorizontal: 24, paddingVertical: 24 },
  formArea: { alignSelf: 'center', maxWidth: 400, width: '100%' },
  intro: { marginBottom: 28 },
  heading: { color: palette.ink, fontFamily: 'Inter', fontSize: 36, fontWeight: '600', letterSpacing: -1.3, lineHeight: 43 },
  headingCompact: { fontSize: 32, lineHeight: 39 },
  subheading: { color: palette.muted, fontFamily: 'Inter', fontSize: 14, lineHeight: 22, marginTop: 8 },
  fields: { gap: 18 },
  field: { gap: 8 },
  label: { color: palette.ink, fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  inputWrapper: { justifyContent: 'center' },
  inputIconLeft: { left: 14, position: 'absolute', zIndex: 1, pointerEvents: 'none' },
  inputIconRight: { position: 'absolute', right: 2, height: 44, width: 44, alignItems: 'center', justifyContent: 'center' },
  input: { backgroundColor: palette.canvas, borderColor: palette.border, borderRadius: 8, borderWidth: 1, color: palette.ink, fontFamily: 'Inter', fontSize: 14, height: 50, paddingLeft: 42, paddingRight: 14, outlineWidth: 0 },
  passwordInput: { paddingRight: 46 },
  inputFocused: { borderColor: palette.primary, boxShadow: '0 0 0 3px rgba(109, 93, 251, 0.12)' },
  options: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: 12, marginTop: 6, marginBottom: 16 },
  remember: { alignItems: 'center', flexDirection: 'row', gap: 8, minHeight: 44 },
  checkbox: { alignItems: 'center', borderColor: palette.border, borderRadius: 4, borderWidth: 1, height: 18, justifyContent: 'center', width: 18 },
  checkboxSelected: { backgroundColor: palette.primary, borderColor: palette.primary },
  smallText: { color: palette.muted, fontFamily: 'Inter', fontSize: 12, lineHeight: 18 },
  textButton: { minHeight: 44, justifyContent: 'center' },
  link: { color: palette.primaryPressed, fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },
  actions: { gap: 12 },
  button: { minHeight: 50, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  submit: { backgroundColor: palette.primary },
  submitPressed: { backgroundColor: palette.primaryPressed },
  submitText: { color: palette.canvas, fontFamily: 'Inter', fontSize: 14, fontWeight: '600' },
  separator: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rule: { flex: 1, height: 1, backgroundColor: '#E4E4E7' },
  separatorText: { color: palette.muted, fontFamily: 'Inter', fontSize: 12 },
  googleButton: { backgroundColor: palette.canvas, borderWidth: 1, borderColor: palette.border },
  googlePressed: { backgroundColor: '#F0F0F3' },
  googleText: { color: palette.ink, fontFamily: 'Inter', fontSize: 14, fontWeight: '500' },
  noticeArea: { paddingTop: 12 },
  notice: { color: palette.primaryPressed, fontFamily: 'Inter', fontSize: 12, lineHeight: 18 },
  footer: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', columnGap: 6, justifyContent: 'center' },
});

