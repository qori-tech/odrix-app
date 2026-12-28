import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useActiveClinic } from './clinic-access';
import { useAuth } from './auth-provider';
import { getPatientAgenda } from '@/lib/patient-agenda-repository';
import { patientAgendaError, type PatientAgenda } from '@/lib/patient-agenda-model';

export function usePatientAgenda(enabled: boolean, sourceKey: string) {
  const { clinic } = useActiveClinic();const { session } = useAuth();
  const scope = `${clinic.id}:${session?.user.id}:${enabled}:${sourceKey}`;
  const [state, setState] = useState<{ scope: string; data: PatientAgenda | null; error: string } | null>(null);
  const [busy, setBusy] = useState(false);const generation = useRef(0);const lock = useRef(false);
  const current = enabled && state?.scope === scope ? state : null;
  const reloadPatientAgenda = useCallback(async () => {
    if (!enabled || lock.current) return;
    lock.current = true;setBusy(true);const version = generation.current;
    try { const data = await getPatientAgenda(clinic.id);if (generation.current === version) setState({ scope, data, error: '' }); }
    catch (error) { if (generation.current === version) setState({ scope, data: null, error: patientAgendaError(error) }); }
    finally { if (generation.current === version) { lock.current = false;setBusy(false); } }
  }, [clinic.id, scope, enabled]);
  useEffect(() => {
    const version = ++generation.current;lock.current = false;
    if (!enabled) return () => { generation.current = version + 1; };
    void Promise.resolve().then(() => { if (generation.current === version) return reloadPatientAgenda(); });
    const refresh = () => { if (Platform.OS === 'web' ? typeof document !== 'undefined' && document.visibilityState === 'visible' : AppState.currentState === 'active') void reloadPatientAgenda(); };
    const timer = setInterval(refresh, 60000);
    const native = Platform.OS !== 'web' ? AppState.addEventListener('change', refresh) : null;
    if (Platform.OS === 'web') window.addEventListener('focus', refresh);
    return () => { generation.current = version + 1;clearInterval(timer);native?.remove();if (Platform.OS === 'web') window.removeEventListener('focus', refresh); };
  }, [enabled, reloadPatientAgenda]);
  return { patientAgenda: current?.data ?? null, patientAgendaLoading: enabled && (busy || !current), patientAgendaError: current?.error ?? '', reloadPatientAgenda };
}
