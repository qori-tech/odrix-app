import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { useActiveClinic } from './clinic-access';
import { useAuth } from './auth-provider';
import { getClinicTeamMetrics } from '@/lib/team-metrics-repository';
import { teamMetricsError, type TeamMetrics } from '@/lib/team-metrics-model';

export function useClinicTeamMetrics() {
  const { clinic } = useActiveClinic(); const { session } = useAuth();
  const scope = `${clinic.id}:${session?.user.id}`;
  const [state, setState] = useState<{ scope: string; data: TeamMetrics | null; error: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0); const lock = useRef(false);
  const current = state?.scope === scope ? state : null;
  const reloadMetrics = useCallback(async () => {
    if (lock.current) return;
    lock.current = true; setBusy(true); const version = generation.current;
    try { const data = await getClinicTeamMetrics(clinic.id); if (version === generation.current) setState({ scope, data, error: '' }); }
    catch (error) { if (version === generation.current) setState({ scope, data: null, error: teamMetricsError(error) }); }
    finally { if (version === generation.current) { lock.current = false; setBusy(false); } }
  }, [clinic.id, scope]);
  useFocusEffect(useCallback(() => {
    const version = ++generation.current; lock.current = false;
    void Promise.resolve().then(() => { if (generation.current === version) return reloadMetrics(); });
    const refresh = () => { if (Platform.OS === 'web' ? typeof document !== 'undefined' && document.visibilityState === 'visible' : AppState.currentState === 'active') void reloadMetrics(); };
    const timer = setInterval(refresh, 60000);
    const native = Platform.OS !== 'web' ? AppState.addEventListener('change', refresh) : null;
    if (Platform.OS === 'web') window.addEventListener('focus', refresh);
    return () => { generation.current = version + 1; clearInterval(timer); native?.remove(); if (Platform.OS === 'web') window.removeEventListener('focus', refresh); };
  }, [reloadMetrics]));
  return { metrics: current?.data ?? null, metricsLoading: busy || !current, metricsError: current?.error ?? '', reloadMetrics };
}
