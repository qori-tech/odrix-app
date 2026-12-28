import { googleNativeBuildRequired } from '@/lib/native-google-session';
import { Redirect, router } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import { useRef, useState, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from './auth-provider';
import { authErrorMessage, validateAuthForm } from '@/lib/auth-model';

export function NativeLoginScreen({ onShowIntro }: { onShowIntro?: () => void } = {}) {
  const insets = useSafeAreaInsets();
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const confirmationInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [showPassword, setShowPassword] = useState(false);
  const { session, loading, recovery, signIn, signUp, signInGoogle, error } = useAuth();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const pending = useRef(false);
  const submit = async () => {
    if (pending.current) return;
    const invalid = validateAuthForm(mode, email, password, confirmation);
    if (invalid) { setNotice(invalid); return; }
    pending.current = true; setBusy(true); setNotice('');
    try {
      if (mode === 'signin') await signIn(email, password, remember);
      else if (await signUp(email, password, remember)) { setMode('signin'); setPassword(''); setConfirmation(''); setShowPassword(false); setNotice('Revisa tu correo y confirma tu cuenta. Después podrás iniciar sesión.'); }
    } catch (error) { setNotice(authErrorMessage(error)); }
    finally { pending.current = false; setBusy(false); }
  };

  const continueWithGoogle = async () => {
    if (pending.current) return;
    pending.current = true; setBusy(true); setNotice('');
    try { await signInGoogle(remember); }
    catch (error) { setNotice(authErrorMessage(error)); }
    finally { pending.current = false; setBusy(false); }
  };
  const changeMode = () => {
    setMode(value => value === 'signin' ? 'signup' : 'signin');
    setPassword(''); setConfirmation(''); setNotice(''); setShowPassword(false);
  };
  if (loading) return <View style={[s.page, s.loading]}><ActivityIndicator color={c.accent} accessibilityLabel="Preparando tu acceso" /></View>;
  if (session && recovery) return <Redirect href="/restablecer-clave" />;
  if (session) return <Redirect href="/dashboard" />;
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <StatusBar style="dark" />
    <View pointerEvents="none" style={s.glow} />
    <View pointerEvents="none" style={s.bottomGlow} />
    <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={[s.scroll, { paddingTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 20) }]}>
      <View style={s.topBar}>
        {(onShowIntro || mode === 'signup') ? <Pressable accessibilityRole="button" accessibilityLabel={mode === 'signup' ? 'Volver a iniciar sesión' : 'Volver a la presentación'} disabled={busy} onPress={mode === 'signup' ? changeMode : onShowIntro} style={({ pressed }) => [s.back, pressed && s.pressed, busy && s.disabled]}><Ionicons name="arrow-back" size={22} color={c.text} /></Pressable> : <View style={s.back} />}
        <Text style={s.brand}>Odrix<Text style={s.brandDot}>.</Text></Text>
      </View>
      <View style={s.form}>
        <View style={s.heading}>
          <Text accessibilityRole="header" style={s.title}>{mode === 'signin' ? 'Tu día empieza aquí.' : 'Dale espacio a tu negocio.'}</Text>
          <Text style={s.description}>{mode === 'signin' ? 'Todo tu negocio, en un solo lugar.' : 'Crea tu cuenta y da el primer paso.'}</Text>
        </View>
        <View style={s.fields}>
          <LoginField label="Correo electrónico" icon="mail-outline" value={email} onChangeText={setEmail} autoComplete="email" keyboardType="email-address" returnKeyType="next" editable={!busy} onSubmitEditing={() => passwordInput.current?.focus()} />
          <LoginField label="Contraseña" icon="lock-closed-outline" value={password} onChangeText={setPassword} secureTextEntry={!showPassword} showPassword={showPassword} onTogglePassword={() => setShowPassword(value => !value)} autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} returnKeyType={mode === 'signup' ? 'next' : 'go'} editable={!busy} onSubmitEditing={() => mode === 'signup' ? confirmationInput.current?.focus() : void submit()} inputRef={passwordInput} />
          {mode === 'signup' && <LoginField label="Confirmar contraseña" icon="lock-closed-outline" value={confirmation} onChangeText={setConfirmation} secureTextEntry={!showPassword} autoComplete="new-password" returnKeyType="go" editable={!busy} onSubmitEditing={() => void submit()} inputRef={confirmationInput} />}
        </View>
        <View style={s.options}>
          <Pressable accessibilityRole="checkbox" accessibilityLabel="Recordarme" accessibilityState={{ checked: remember, disabled: busy }} disabled={busy} onPress={() => setRemember(value => !value)} style={({ pressed }) => [s.remember, pressed && s.pressed]}>
            <View style={[s.checkbox, remember && s.checkboxChecked]}>{remember && <Ionicons name="checkmark" size={12} color={c.buttonInk} />}</View><Text style={s.optionText}>Recordarme</Text>
          </Pressable>
          {mode === 'signin' && <Pressable accessibilityRole="button" disabled={busy} onPress={() => router.push('/recuperar-clave')} style={({ pressed }) => [s.forgot, pressed && s.pressed]}><Text style={s.link}>¿Olvidaste tu contraseña?</Text></Pressable>}
        </View>
        {!!(notice || error) && <View accessibilityLiveRegion="polite" style={s.notice}><Ionicons name="information-circle-outline" size={18} color={c.accent} /><Text style={s.noticeText}>{notice || error}</Text></View>}
        <Pressable accessibilityRole="button" disabled={busy} accessibilityState={{ busy, disabled: busy }} onPress={() => void submit()} style={({ pressed }) => [s.button, pressed && s.buttonPressed, busy && s.disabled]}>
          {busy ? <ActivityIndicator color={c.buttonInk} /> : <><Text style={s.buttonText}>{mode === 'signin' ? 'Iniciar sesión' : 'Crear cuenta'}</Text><Ionicons name="arrow-forward" size={19} color={c.buttonInk} /></>}
        </Pressable>
        <View style={s.divider}><View style={s.dividerLine} /><Text style={s.dividerText}>o</Text><View style={s.dividerLine} /></View>
        <Pressable accessibilityRole="button" accessibilityLabel="Continuar con Google" accessibilityHint="Abre Google en el navegador para iniciar sesión" disabled={busy} accessibilityState={{ disabled: busy }} onPress={() => void continueWithGoogle()} style={({ pressed }) => [s.googleButton, pressed && s.googlePressed, busy && s.disabled]}>
          <Image source={require('../../assets/images/google-mark.svg')} style={s.googleMark} contentFit="contain" accessible={false} />
          <Text style={s.googleText}>Continuar con Google</Text>
        </Pressable>
        <Text style={s.googleHint}>{googleNativeBuildRequired() ? 'Google requiere la app instalada.' : 'Acceso seguro con tu cuenta de Google'}</Text>
        <View style={s.bottom}>
          <Pressable accessibilityRole="button" disabled={busy} onPress={changeMode} style={({ pressed }) => [s.switchMode, pressed && s.pressed]}><Text style={s.footerText}>{mode === 'signin' ? '¿Aún no tienes cuenta?  ' : '¿Ya tienes cuenta?  '}<Text style={s.footerLink}>{mode === 'signin' ? 'Regístrate' : 'Inicia sesión'}</Text></Text></Pressable>
        </View>
      </View>
      <View style={s.footer}><View style={s.footerLine} /><Text style={s.footerNote}>Tu negocio. A tu ritmo.</Text></View>
    </ScrollView>
  </KeyboardAvoidingView>;
}

function LoginField({ label, icon, inputRef, onTogglePassword, showPassword, ...props }: TextInputProps & { label: string; icon: keyof typeof Ionicons.glyphMap; inputRef?: RefObject<ComponentRef<typeof TextInput> | null>; onTogglePassword?: () => void; showPassword?: boolean }) {
  const [focused, setFocused] = useState(false);
  return <View style={[s.inputShell, focused && s.inputFocused]}>
    <Ionicons name={icon} size={18} color={focused ? c.accent : c.icon} />
    <TextInput {...props} ref={inputRef} accessibilityLabel={label} placeholder={label} placeholderTextColor={c.muted} selectionColor={c.accent} style={s.input} autoCapitalize="none" autoCorrect={false} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} />
    {onTogglePassword && <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} disabled={props.editable === false} onPress={onTogglePassword} style={s.eye}><Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={c.muted} /></Pressable>}
  </View>;
}

const c = { page: '#FFFFFF', surface: '#F3F0FF', border: '#E3DDF8', text: '#18181B', muted: '#71717D', icon: '#6D5DFB', accent: '#6D5DFB', button: '#6D5DFB', buttonPressed: '#5C4BF0', buttonInk: '#FFFFFF' };
const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: c.page }, loading: { alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute', width: 160, height: 160, top: -115, left: -80, borderRadius: 100, backgroundColor: 'rgba(181, 163, 255, 0.24)', boxShadow: '0 0 120px 75px rgba(149, 124, 247, 0.18)' },
  bottomGlow: { position: 'absolute', width: 140, height: 140, bottom: -100, right: -100, borderRadius: 100, backgroundColor: 'rgba(183, 171, 255, 0.2)', boxShadow: '0 0 100px 60px rgba(183, 171, 255, 0.16)' },
  scroll: { flexGrow: 1, paddingHorizontal: 28 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  back: { minWidth: 44, minHeight: 44, marginLeft: -10, justifyContent: 'center', alignItems: 'center' }, brand: { color: c.text, fontSize: 22, fontWeight: '600', letterSpacing: -1 }, brandDot: { color: c.accent },
  form: { flex: 1, width: '100%', maxWidth: 420, alignSelf: 'center', justifyContent: 'center', paddingTop: 48, paddingBottom: 48 },
  heading: { marginBottom: 32 }, title: { fontSize: 28, lineHeight: 35, fontWeight: '600', color: c.text, letterSpacing: -0.9 }, description: { fontSize: 13, lineHeight: 20, color: c.muted, marginTop: 8 },
  fields: { gap: 16 }, inputShell: { minHeight: 58, paddingLeft: 20, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: c.border, borderRadius: 30, backgroundColor: c.surface }, inputFocused: { borderColor: c.accent, backgroundColor: '#ECE7FF' },
  input: { flex: 1, minWidth: 0, minHeight: 56, paddingVertical: 12, paddingHorizontal: 0, fontSize: 14, color: c.text }, eye: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  options: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8, marginTop: 12, marginBottom: 24 }, remember: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }, checkbox: { width: 16, height: 16, borderRadius: 4, borderWidth: 1, borderColor: c.muted, alignItems: 'center', justifyContent: 'center' }, checkboxChecked: { backgroundColor: c.accent, borderColor: c.accent }, optionText: { color: c.text, fontSize: 11 }, forgot: { minHeight: 44, justifyContent: 'center' }, link: { color: c.accent, fontSize: 11 },
  button: { minHeight: 58, borderRadius: 30, backgroundColor: c.button, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, paddingHorizontal: 20 }, buttonPressed: { backgroundColor: c.buttonPressed }, buttonText: { color: c.buttonInk, fontSize: 14, fontWeight: '700' }, disabled: { opacity: 0.5 }, pressed: { opacity: 0.65 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', borderRadius: 14, padding: 12, backgroundColor: '#F0EDFF', marginBottom: 16 }, noticeText: { flex: 1, color: '#54447A', fontSize: 12, lineHeight: 18 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 14, marginVertical: 20 }, dividerLine: { flex: 1, height: 1, backgroundColor: c.border }, dividerText: { color: c.muted, fontSize: 11 },
  googleButton: { backgroundColor: '#FAF8FF', minHeight: 56, borderRadius: 30, borderWidth: 1, borderColor: c.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 20 }, googlePressed: { backgroundColor: c.surface, borderColor: c.accent }, googleMark: { width: 20, height: 20 }, googleText: { color: c.text, fontSize: 13, fontWeight: '500' }, googleHint: { color: c.muted, fontSize: 10, textAlign: 'center', marginTop: 8 },
  bottom: { marginTop: 12 }, switchMode: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, footerText: { textAlign: 'center', fontSize: 12, lineHeight: 20, color: c.muted }, footerLink: { color: c.accent, fontWeight: '600' },
  footer: { alignItems: 'center', gap: 12, paddingBottom: 8 }, footerLine: { width: 32, height: 3, borderRadius: 2, backgroundColor: '#A58CF5' }, footerNote: { color: c.muted, fontSize: 10, letterSpacing: 0.4 },
});
