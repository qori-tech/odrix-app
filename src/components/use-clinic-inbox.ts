import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useActiveClinic } from './clinic-access';
import { useAuth } from './auth-provider';
import { EMPTY_INBOX, inboxError, type ClinicInbox } from '@/lib/clinic-inbox-model';
import { getClinicInbox, markClinicInboxRead } from '@/lib/clinic-inbox-repository';

export function useClinicInbox() {
  const { clinic } = useActiveClinic(); const { session } = useAuth();
  const scope = `${clinic.id}:${session?.user.id}`;
  const [state, setState] = useState<{ scope: string; data: ClinicInbox | null; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const current = state?.scope === scope ? state : null;
  const generation = useRef(0); const lock = useRef(false);
  const reloadInbox = useCallback(async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true); const version = generation.current;
    try { const data = await getClinicInbox(clinic.id); if (version === generation.current) setState({ scope, data, error: '' }); }
    catch (failure) { if (version === generation.current) setState({ scope, data: null, error: inboxError(failure) }); }
    finally { if (version === generation.current) { lock.current = false; setBusy(false); } }
  }, [clinic.id, scope]);
  useEffect(() => {
    const version = ++generation.current; lock.current = false;
    void Promise.resolve().then(() => { if (generation.current === version) return reloadInbox(); });
    const refresh = () => { if (Platform.OS !== 'web' ? AppState.currentState === 'active' : typeof document !== 'undefined' && document.visibilityState === 'visible') void reloadInbox(); };
    const timer = setInterval(refresh, 60000);
    const native = Platform.OS !== 'web' ? AppState.addEventListener('change', refresh) : null;
    if (Platform.OS === 'web') window.addEventListener('focus', refresh);
    return () => { generation.current = version + 1; clearInterval(timer); native?.remove(); if (Platform.OS === 'web') window.removeEventListener('focus', refresh); };
  }, [reloadInbox]);
  const markInboxRead = async (ids: readonly string[]) => {
    if (lock.current || !current?.data || current.error) throw new Error('Actualiza la bandeja antes de marcar avisos.');
    lock.current = true; setBusy(true); const version = generation.current;
    try {
      const data = await markClinicInboxRead(clinic.id, ids);
      if (version !== generation.current) throw new Error('La sesión cambió.');
      setState({ scope, data, error: '' });
    } catch (failure) {
      if (version === generation.current && failure && typeof failure === 'object' && 'code' in failure && failure.code === '42501') setState({ scope, data: null, error: inboxError(failure) });
      throw new Error(inboxError(failure));
    } finally { if (version === generation.current) { lock.current = false; setBusy(false); } }
  };
  return { inbox: current?.data ?? EMPTY_INBOX, inboxReady: !!current?.data, inboxLoading: busy || !current, inboxError: current?.error ?? '', reloadInbox, markInboxRead };
}
