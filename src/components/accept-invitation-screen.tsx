import { useAuth } from '@/components/auth-provider';
import { authErrorMessage } from '@/lib/auth-model';
import { validateNewPassword } from '@/lib/password-model';
import { getSupabase } from '@/lib/supabase';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

type Invitation = { id: string; clinic: string; role: string; email: string; status: string; expired: boolean };
export default function AcceptInvitation({ invitationId, skipVerification=false }: { invitationId?:string; skipVerification?:boolean } = {}) {
  const params = useLocalSearchParams<{ invitacion?: string; token_hash?: string; type?: string }>();
  const { session, loading, signIn, signOut } = useAuth();
  const [snapshot, setSnapshot] = useState<{key:string;data:Invitation}>();
  const [email, setEmail] = useState('');const [password, setPassword] = useState('');const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);const [error, setError] = useState('');
  const lock = useRef(false);const verifiedToken = useRef('');
  const id = invitationId ?? (typeof params.invitacion === 'string' ? params.invitacion : '');
  const viewerId=session?.user.id;
  const snapshotKey=viewerId+':'+id;
  const invitation=snapshot?.key===snapshotKey?snapshot.data:undefined;
  const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
  useEffect(() => {
    if (skipVerification || loading || !validId || typeof params.token_hash !== 'string' || params.type !== 'invite' || verifiedToken.current === params.token_hash) return;
    verifiedToken.current = params.token_hash;setBusy(true);setError('');
    void getSupabase().auth.verifyOtp({ token_hash: params.token_hash, type: 'invite' }).then(({ error }) => {
      if (error) { setError('El enlace ha vencido o ya se utilizó. Inicia sesión con el correo invitado o solicita otra invitación.');return; }
      router.replace({ pathname: '/aceptar-invitacion', params: { invitacion: id } });
    }).catch(() => setError('No se pudo verificar el enlace.')).finally(() => setBusy(false));
  }, [skipVerification, loading, validId, id, params.token_hash, params.type]);
  useEffect(() => {
    let active = true;
    if (!viewerId || !validId) return;
    void getSupabase().rpc('get_my_team_invitation', { p_id: id }).then(({ data, error }) => { if (!active) return;if (error) setError('Esta invitación no está disponible para tu cuenta. Comprueba el correo con el que entraste.');else { setSnapshot({key:snapshotKey,data:data as Invitation});setError(''); } });
    return () => { active = false; };
  }, [viewerId, id, validId, snapshotKey]); // Account identity, not token refreshes, determines the invitation.
  const submit = async () => {
    if (lock.current || busy || loading || !validId) return;
    if (session && (!invitation || invitation.expired || invitation.status === 'revoked')) return;
    if (session && invitation?.status !== 'accepted') { const invalid = validateNewPassword(password, confirmation);if (invalid) { setError(invalid);return; } }
    lock.current = true;setBusy(true);setError('');
    try {
      if (!session) { await signIn(email, password, false);setPassword('');return; }
      if (invitation?.status !== 'accepted') {
        const saved = await getSupabase().auth.updateUser({ password });if (saved.error) throw saved.error;
      }
      const accepted = await getSupabase().rpc('accept_team_invitation', { p_id: id });if (accepted.error) throw accepted.error;
      setPassword('');setConfirmation('');router.replace('/dashboard');
    } catch (failure) { setError(authErrorMessage(failure)); }
    finally { lock.current = false;setBusy(false); }
  };
  return <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"><View style={s.card}>
    <Text accessibilityRole="header" style={s.title}>Únete a tu clínica</Text>
    <Text style={s.muted}>{!validId ? 'El enlace de invitación no es válido.' : loading || busy ? 'Comprobando invitación…' : invitation ? `${invitation.clinic} · ${invitation.role}` : session ? 'Comprobando el correo invitado.' : 'Abre el enlace de tu correo o inicia sesión con la cuenta invitada.'}</Text>
    {invitation && <Text style={s.muted}>{invitation.email}{invitation.expired ? ' · Invitación vencida' : invitation.status === 'revoked' ? ' · Invitación revocada' : ''}</Text>}
    {validId && !loading && !session && <TextInput accessibilityLabel="Correo invitado" placeholder="Correo electrónico" autoCapitalize="none" autoComplete="email" keyboardType="email-address" value={email} onChangeText={setEmail} editable={!busy} style={s.input} />}
    {validId && !loading && (!session || (invitation && invitation.status === 'pending' && !invitation.expired)) && <>
      <Text style={s.muted}>{session ? 'Define tu contraseña de acceso (mínimo 8 caracteres).' : 'Contraseña de tu cuenta'}</Text>
      <TextInput accessibilityLabel={session ? 'Nueva contraseña' : 'Contraseña'} secureTextEntry autoCapitalize="none" autoComplete={session ? 'new-password' : 'current-password'} maxLength={128} value={password} onChangeText={setPassword} editable={!busy} style={s.input} />
      {session && <TextInput accessibilityLabel="Confirmar contraseña" placeholder="Confirmar contraseña" secureTextEntry autoCapitalize="none" autoComplete="new-password" maxLength={128} value={confirmation} onChangeText={setConfirmation} editable={!busy} style={s.input} />}
    </>}
    {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    {validId && (!session || (invitation && !invitation.expired && invitation.status !== 'revoked')) && <Pressable accessibilityRole="button" disabled={busy || loading} onPress={() => void submit()} style={[s.primary, (busy || loading) && { opacity: .5 }]}><Text style={s.primaryText}>{busy ? 'Espera…' : session ? invitation?.status === 'accepted' ? 'Entrar a la clínica' : 'Guardar contraseña y aceptar' : 'Iniciar sesión'}</Text></Pressable>}
    {session && <Pressable accessibilityRole="button" disabled={busy} onPress={async () => { try { await signOut();setPassword('');setConfirmation(''); } catch { setError('No se pudo cerrar la sesión.'); } }} style={s.secondary}><Text style={s.muted}>Cambiar de cuenta</Text></Pressable>}
  </View></ScrollView>;
}
const s = StyleSheet.create({page:{flexGrow:1,padding:24,justifyContent:'center',backgroundColor:'#F8F9FC'},card:{width:'100%',maxWidth:440,alignSelf:'center',gap:16},title:{fontSize:26,fontWeight:'600',color:'#18181B'},muted:{fontSize:13,lineHeight:21,color:'#71717A'},input:{minHeight:48,borderRadius:9,borderWidth:1,borderColor:'#D4D4D8',backgroundColor:'#FFFFFF',paddingHorizontal:12,color:'#18181B'},error:{fontSize:13,lineHeight:20,color:'#BE123C'},primary:{minHeight:46,padding:12,borderRadius:9,alignItems:'center',justifyContent:'center',backgroundColor:'#6D5DFB'},primaryText:{fontSize:13,fontWeight:'600',color:'#FFFFFF'},secondary:{padding:12,alignItems:'center'}});
