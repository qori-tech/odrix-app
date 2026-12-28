import { useEffect, useState, type ReactNode } from 'react';
import { useURL } from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { AuthLoading, useAuth } from './auth-provider';
import { useNativeTheme } from './native-theme';
import { authErrorMessage } from '@/lib/auth-model';
import { nativeAccountRedirect, type NativeAccountFlow } from '@/lib/native-account-link-model';
import type { AccountLinkResult } from '@/lib/native-account-link-completion';

/** Auth owns session validation; routes only render after the callback completes. */
export function NativeAccountLinkGate({ flow, children }: { flow: NativeAccountFlow; children: (result: AccountLinkResult) => ReactNode }) {
  const externalURL = useURL();
  const params = useLocalSearchParams();
  const { loading, session, completeAccountLink, signOut } = useAuth();
  const { themeStyle } = useNativeTheme();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ key: string; value: AccountLinkResult }>();
  const [failure, setFailure] = useState<{ key: string; cause: unknown }>();
  const base = nativeAccountRedirect(flow);
  const query = new URLSearchParams();
  let invalid = false;
  for (const key of ['invitacion', 'code', 'token_hash', 'type', 'sb_flow_id', 'error', 'error_code']) {
    const value = params[key];
    if (Array.isArray(value)) invalid = true;
    else if (typeof value === 'string') query.set(key, value);
  }
  // Admin invitation emails may carry their session in a fragment, absent from router params.
  const fragmentURL = externalURL?.startsWith(base + '?') && externalURL.includes('#') ? externalURL : undefined;
  const url = fragmentURL ?? `${base}${query.size ? '?' + query : ''}`;
  const key = `${url}:${attempt}`;
  const internalRecovery = flow === 'recovery' && !query.has('code') && !query.has('token_hash') && !fragmentURL && !query.has('error') && !query.has('error_code');
  useEffect(() => {
    if (loading || internalRecovery || result?.key === key) return;
    let active = true;
    void (invalid ? Promise.reject({ code: 'account_link_invalid' }) : completeAccountLink(url, flow))
      .then(value => { if (active) setResult({ key, value }); })
      .catch(cause => { if (active) setFailure({ key, cause }); });
    return () => { active = false; };
  }, [url, flow, key, invalid, loading, internalRecovery, result?.key, completeAccountLink]);
  if (internalRecovery) return children({ flow, userId: session?.user.id ?? null });
  const error = failure?.key === key ? failure.cause : undefined;
  if (error) return <ScrollView contentContainerStyle={themeStyle(s.page)}>
    <Text style={themeStyle(s.title)}>Revisa tu enlace</Text>
    <Text accessibilityRole="alert" style={themeStyle(s.message)}>{authErrorMessage(error)}</Text>
    <Pressable accessibilityRole="button" style={s.button} onPress={() => setAttempt(value => value + 1)}><Text style={s.label}>Reintentar</Text></Pressable>
    {flow === 'recovery' && <Pressable accessibilityRole="button" style={s.secondary} onPress={() => router.replace('/recuperar-clave')}><Text style={themeStyle(s.link)}>Solicitar otro enlace</Text></Pressable>}
    {!!session && <Pressable accessibilityRole="button" style={s.secondary} onPress={async () => {
      try { await signOut(); setAttempt(value => value + 1); }
      catch (cause) { setFailure({ key, cause }); }
    }}><Text style={themeStyle(s.link)}>Cambiar de cuenta</Text></Pressable>}
    <Pressable accessibilityRole="button" style={s.secondary} onPress={() => router.replace('/')}><Text style={themeStyle(s.link)}>Volver al inicio</Text></Pressable>
  </ScrollView>;
  if (loading || result?.key !== key || (flow !== 'invite' && result.value.userId && session?.user.id !== result.value.userId)) return <AuthLoading />;
  return children(result.value);
}
const s = StyleSheet.create({ page: { flexGrow: 1, justifyContent: 'center', padding: 28, gap: 18, backgroundColor: '#F8F9FC' }, title: { fontSize: 24, fontWeight: '600', color: '#18181B' }, message: { fontSize: 14, lineHeight: 22, color: '#71717A' }, button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#6D5DFB' }, label: { color: '#FFFFFF', fontWeight: '600' }, secondary: { minHeight: 44, alignItems: 'center', justifyContent: 'center' }, link: { color: '#6D5DFB', fontSize: 14 } });
