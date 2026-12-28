import { nativeAccountRedirect, type NativeAccountFlow } from '@/lib/native-account-link-model';
import { completeNativeAccountLink, requireNativeAccountBuild } from '@/lib/native-account-session';
import type { AccountLinkResult } from '@/lib/native-account-link-completion';
import { RECOVERY_STORAGE_KEY as RECOVERY_KEY } from '@/lib/auth-state-keys';
import { signInWithNativeGoogle } from '@/lib/native-google-session';
import type { Session, User } from '@supabase/supabase-js';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from 'react-native';
import { getPublicSupabaseConfig, getSupabase } from '@/lib/supabase';
import { prepareGoogleSignIn } from '@/lib/google-auth';
import { authStorage, setRememberSession } from '@/lib/auth-storage';


type AuthState = { session: Session | null; loading: boolean; error: string };
type AuthContext = AuthState & {
  recovery: boolean;
  finishRecovery: () => Promise<void>;
  refreshUser: () => Promise<User>;
  signIn: (email: string, password: string, remember: boolean) => Promise<void>;
  signInGoogle: (remember: boolean) => Promise<void>;
  completeAccountLink: (url:string,flow:NativeAccountFlow) => Promise<AccountLinkResult>;
  signUp: (email: string, password: string, remember: boolean) => Promise<boolean>;
  signOut: () => Promise<void>;
};
const Context = createContext<AuthContext | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true, error: '' });
  const [recovery, setRecovery] = useState(false);
  useEffect(() => {
    let active = true, version = 0;
    let pendingUpdate: ReturnType<typeof setTimeout> | undefined;
    let unsubscribe = () => {};
    let stopRefresh = () => {};
    try {
      const client = getSupabase();
      const { data: { subscription } } = client.auth.onAuthStateChange((event, eventSession) => {
        // Bootstrap validates restored sessions with Auth before exposing a screen.
        // Keep this callback synchronous to avoid Supabase's auth lock deadlocks.
        if (event === 'INITIAL_SESSION' || !active) return;
        version += 1;
        const eventVersion = version;
        clearTimeout(pendingUpdate);
        // BroadcastChannel also carries other tabs' sessions. Read this client's
        // storage so a tab-only session cannot be replaced by another tab's user.
        pendingUpdate = setTimeout(() => {
          void client.auth.getSession().then(async ({ data, error }) => {
            if (!active || version !== eventVersion) return;
            // A different tab may have confirmed an email while this client's
            // cached session still contains the previous address.
            if (!error && data.session) {
              const verified = await client.auth.getUser();
              if (verified.error) throw verified.error;
              if (!verified.data.user || verified.data.user.id !== data.session.user.id) throw new Error('Session changed');
              data.session = { ...data.session, user: verified.data.user };
            }
            if (!active || version !== eventVersion) return;
            if (event === 'PASSWORD_RECOVERY' && data.session?.user.id === eventSession?.user.id && data.session) await authStorage.setItem(RECOVERY_KEY, data.session.user.id);
            const recovering = !!data.session && await authStorage.getItem(RECOVERY_KEY) === data.session.user.id;
            if (!data.session) await authStorage.removeItem(RECOVERY_KEY);
            if (active && version === eventVersion) { setRecovery(recovering); setState({ session: error ? null : data.session, loading: false, error: error ? 'No se pudo actualizar tu sesión. Inicia sesión de nuevo.' : '' }); }
          }).catch(() => {
            if (active && version === eventVersion) setState({ session: null, loading: false, error: 'No se pudo actualizar tu sesión. Inicia sesión de nuevo.' });
          });
        }, 0);
      });
      unsubscribe = () => subscription.unsubscribe();
      const initialVersion = version;
      void (async () => {
        try {
          const { data, error } = await client.auth.getSession();
          if (error) throw error;
          let session = data.session;
          if (session) {
            const verified = await client.auth.getUser();
            if (verified.error) {
              if ([401, 403].includes(verified.error.status ?? 0)) {
                await client.auth.signOut({ scope: 'local' });
                session = null;
              } else throw verified.error;
            } else if (verified.data.user) session = { ...session, user: verified.data.user };
            else session = null;
          }
          const recovering = !!session && await authStorage.getItem(RECOVERY_KEY) === session.user.id;
          if (!session) await authStorage.removeItem(RECOVERY_KEY);
          if (active && version === initialVersion) { setRecovery(recovering); setState({ session, loading: false, error: '' }); }
        } catch {
          if (active && version === initialVersion) setState({ session: null, loading: false, error: 'No se pudo verificar tu sesión. Revisa la conexión e inicia sesión de nuevo.' });
        }
      })();
      if (Platform.OS !== 'web') {
        const refresh = (status: string) => status === 'active' ? client.auth.startAutoRefresh() : client.auth.stopAutoRefresh();
        refresh(AppState.currentState ?? 'unknown');
        const listener = AppState.addEventListener('change', refresh);
        stopRefresh = () => { listener.remove(); client.auth.stopAutoRefresh(); };
      }
    } catch {
      // Resolve asynchronously so a missing environment remains a recoverable UI state.
      void Promise.resolve().then(() => { if (active) setState({ session: null, loading: false, error: 'No se pudo preparar el acceso. Revisa la configuración de Supabase.' }); });
    }
    return () => { active = false; clearTimeout(pendingUpdate); unsubscribe(); stopRefresh(); };
  }, []);

  const signIn = async (email: string, password: string, remember: boolean) => {
    setRememberSession(remember);
    const { error } = await getSupabase().auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw error;
    await authStorage.removeItem(RECOVERY_KEY); setRecovery(false);
  };
  const signUp = async (email: string, password: string, remember: boolean) => {
    if (Platform.OS !== 'web') requireNativeAccountBuild();
    setRememberSession(remember);
    const { data, error } = await getSupabase().auth.signUp({ email: email.trim().toLowerCase(), password,
      options: { emailRedirectTo: Platform.OS === 'web' && typeof window !== 'undefined' ? `${window.location.origin}/` : nativeAccountRedirect('signup') },
    });
    if (error) throw error;
    return !data.session;
  };
  const signInGoogle = async (remember: boolean) => {
    setRememberSession(remember);
    if (Platform.OS !== 'web') {
      await signInWithNativeGoogle(getSupabase().auth, getPublicSupabaseConfig());
      await authStorage.removeItem(RECOVERY_KEY); setRecovery(false);
      return;
    }
    if (typeof window === 'undefined') throw { code: 'google_callback_invalid' };
    const url = await prepareGoogleSignIn(getSupabase().auth, window.location.origin, getPublicSupabaseConfig());
    await authStorage.removeItem(RECOVERY_KEY); setRecovery(false);
    window.location.assign(url);
  };
  const completeAccountLink = useCallback(async (url:string,flow:NativeAccountFlow) => {
    const result = await completeNativeAccountLink(url,flow);
    if (result.userId) {
      const client=getSupabase();const verified=await client.auth.getUser();const local=await client.auth.getSession();
      if(verified.error||local.error||!verified.data.user||verified.data.user.id!==result.userId||local.data.session?.user.id!==result.userId)throw{code:'session_not_found'};
      if(flow==='recovery')await authStorage.setItem(RECOVERY_KEY,result.userId);
      else if(flow!=='email_change')await authStorage.removeItem(RECOVERY_KEY);
      const recovering=await authStorage.getItem(RECOVERY_KEY)===result.userId;
      setRecovery(recovering);setState({session:{...local.data.session,user:verified.data.user},loading:false,error:''});
    }
    return result;
  },[]);
  const signOut = async () => {
    const client = getSupabase();
    const { error } = await client.auth.signOut({ scope: 'local' });
    if (error) {
      // A best-effort remote revoke may fail after the SDK clears the local session.
      const { data } = await client.auth.getSession();
      if (data.session) throw error;
    }
    setState({ session: null, loading: false, error: '' });
    await authStorage.removeItem(RECOVERY_KEY); setRecovery(false);
  };
  const finishRecovery = async () => { await authStorage.removeItem(RECOVERY_KEY); setRecovery(false); };
  const refreshUser = useCallback(async () => {
    const client = getSupabase();
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    const local = await client.auth.getSession();
    if (!data.user || local.error || data.user.id !== local.data.session?.user.id) throw { code: 'session_not_found' };
    const user = data.user;
    setState(previous => previous.session?.user.id === user.id ? { ...previous, session: { ...previous.session, user } } : previous);
    return user;
  }, []);
  return <Context.Provider value={{ ...state, recovery, finishRecovery, refreshUser, signIn, signInGoogle, completeAccountLink, signUp, signOut }}>{children}</Context.Provider>;
}
export function useAuth() {
  const auth = useContext(Context);
  if (!auth) throw new Error('AuthProvider is required.');
  return auth;
}
export function AuthLoading() {
  return <View style={s.loading}><ActivityIndicator color="#6D5DFB" /><Text role="status" style={s.label}>Comprobando sesión…</Text></View>;
}
const s = StyleSheet.create({ loading: { flex: 1, minHeight: 180, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: '#F8F9FC' }, label: { fontFamily: 'Inter', fontSize: 13, color: '#71717A' } });
