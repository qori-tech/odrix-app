import { useEffect, useRef, useState } from 'react';
import { getPatientHistory, savePatientHistory } from '@/lib/patient-history-repository';
import { emptyHistory, historyError, historyPayload, validateHistory, type PatientHistory, type StoredHistory } from '@/lib/patient-history-model';
import { useActiveClinic } from './clinic-access';

type Snapshot = { key: string; record: StoredHistory | null; error: string };
export function usePatientHistory(patientId: string | undefined, enabled: boolean) {
  const { clinic } = useActiveClinic();
  const [attempt, setAttempt] = useState(0);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const generation = useRef(0);
  const lock = useRef(false);
  const key = `${clinic.id}:${patientId}:${attempt}`;
  const current = snapshot?.key === key ? snapshot : null;
  useEffect(() => {
    const version = ++generation.current;
    if (enabled && patientId) void getPatientHistory(clinic.id,patientId).then(record => {
      if (generation.current === version) setSnapshot({ key, record, error: '' });
    }).catch(error => {
      if (generation.current === version) setSnapshot({ key, record: null, error: historyError(error) });
    });
    return () => { generation.current += 1; };
  }, [clinic.id, patientId, key, enabled]);
  const saveHistory = async (history: PatientHistory) => {
    if (!enabled || !patientId || !current || current.error) throw new Error('Carga los antecedentes antes de guardar.');
    if (lock.current) throw new Error('Ya se están guardando los antecedentes.');
    const validation = validateHistory(history);
    if (validation) throw new Error(validation);
    lock.current = true; setSaving(key);
    const version = generation.current;
    try {
      const record = await savePatientHistory(historyPayload(clinic.id,patientId,history,current.record?.updated_at ?? null));
      if (generation.current === version) setSnapshot({ key, record, error: '' });
      return record;
    } catch (error) { throw new Error(historyError(error)); }
    finally { lock.current = false; if (generation.current === version) setSaving(null); }
  };
  return { history: current?.record ?? emptyHistory(), historyLoading: enabled && !!patientId && !current,
    historyError: current?.error ?? '', historyRevision: current?.record?.updated_at ?? null,
    saveHistory, historyKey: key, historySaving: saving === key, reloadHistory: () => { if (!lock.current) setAttempt(value => value + 1); } };
}
