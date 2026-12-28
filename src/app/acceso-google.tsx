import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { AuthLoading, useAuth } from '@/components/auth-provider';
import { googleCallbackError } from '@/lib/google-auth';

export default function GoogleCallback() {
  const { session, loading, recovery, error: sessionError } = useAuth();
  const params = useLocalSearchParams<{ error?: string; error_code?: string }>();
  if (loading) return <AuthLoading />;
  const failed = !!params.error || !!params.error_code;
  if (!failed && session) return <Redirect href={recovery ? '/restablecer-clave' : '/dashboard'} />;
  return <View style={s.page}><View style={s.card}>
    <Text accessibilityRole="header" style={s.title}>Acceso con Google</Text>
    <Text accessibilityRole="alert" style={s.message}>{failed ? googleCallbackError(params.error ?? params.error_code) : sessionError || googleCallbackError(undefined)}</Text>
    <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={s.button}><Text style={s.buttonText}>{session ? 'Continuar con mi sesión' : 'Volver al login'}</Text></Pressable>
  </View></View>;
}
const s = StyleSheet.create({ page: { flex: 1, backgroundColor: '#F8F9FC', justifyContent: 'center', padding: 24 }, card: { width: '100%', maxWidth: 440, alignSelf: 'center', gap: 20 }, title: { fontSize: 28, fontWeight: '600', color: '#18181B', letterSpacing: -0.8 }, message: { fontSize: 14, lineHeight: 22, color: '#71717A' }, button: { minHeight: 48, backgroundColor: '#6D5DFB', borderRadius: 10, padding: 14, alignItems: 'center', justifyContent: 'center' }, buttonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' } });
