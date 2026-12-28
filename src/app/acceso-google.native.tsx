import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthLoading, useAuth } from '@/components/auth-provider';
import { authErrorMessage } from '@/lib/auth-model';
import { NATIVE_GOOGLE_CALLBACK } from '@/lib/native-google-auth';
import { completeNativeGoogleSignIn } from '@/lib/native-google-session';

export default function NativeGoogleCallback() {
  const { session, loading, recovery, error: sessionError } = useAuth();
  const { code, error, error_code, sb_flow_id } = useLocalSearchParams<{ code?: string; error?: string; error_code?: string; sb_flow_id?: string }>();
  const [failure, setFailure] = useState('');
  const [completed, setCompleted] = useState(false);
  const invalid = Object.values({ code, error, error_code, sb_flow_id }).some(value => value !== undefined && typeof value !== 'string');
  useEffect(() => {
    if (invalid) return;
    let active = true;
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({ code, error, error_code, sb_flow_id })) {
      if (typeof value === 'string') query.set(key, value);
    }
    void completeNativeGoogleSignIn(`${NATIVE_GOOGLE_CALLBACK}?${query}`).then(() => { if (active) setCompleted(true); }).catch(cause => { if (active) setFailure(authErrorMessage(cause)); });
    return () => { active = false; };
  }, [code, error, error_code, sb_flow_id, invalid]);
  const message = invalid ? authErrorMessage({ code: 'google_callback_invalid' }) : failure || sessionError;
  if (session && completed && !message) return <Redirect href={recovery ? '/restablecer-clave' : '/dashboard'} />;
  if (!message && (loading || !completed || !session)) return <AuthLoading />;
  return <View style={s.screen}><Text accessibilityRole="header" style={s.title}>Acceso con Google</Text><Text accessibilityRole="alert" style={s.message}>{message}</Text><Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={s.button}><Text style={s.label}>Volver al login</Text></Pressable></View>;
}
const s = StyleSheet.create({ screen: { flex: 1, backgroundColor: '#F8F9FC', padding: 24, justifyContent: 'center', gap: 20 }, title: { fontSize: 24, color: '#18181B', fontWeight: '600' }, message: { fontSize: 13, lineHeight: 20, color: '#71717A' }, button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#6D5DFB' }, label: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' } });
