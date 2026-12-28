import { useNativeTheme } from '@/components/native-theme';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { listDentalFindings, addDentalFinding } from '@/lib/dental-finding-repository';
import { dentalError, findingPayload, validateFinding, type DentalFinding, type FindingDraft, type StoredFinding } from '@/lib/dental-finding-model';
import { useActiveClinic } from './clinic-access';
import { useClinicStore } from './clinic-store';
import { PatientOdontogram } from './patient-odontogram';
import { appColor } from './app-colors';

export function PersistentOdontogram({ patientId }: { patientId: string }) {
  const { themeStyle } = useNativeTheme();
  const { clinic } = useActiveClinic();
  const { profile, canClinical } = useClinicStore();
  const [snapshot, setSnapshot] = useState<{ attempt: number; rows: StoredFinding[]; error: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const active = useRef(false); const lock = useRef(false);
  const current = snapshot?.attempt === attempt ? snapshot : null;
  useEffect(() => {
    let valid = true; active.current = true;
    if (canClinical) void listDentalFindings(clinic.id,patientId).then(rows => {
      if (valid) setSnapshot({ attempt, rows, error: '' });
    }).catch(error => { if (valid) setSnapshot({ attempt, rows: [], error: dentalError(error) }); });
    return () => { valid = false; active.current = false; };
  }, [clinic.id,patientId,canClinical,attempt]);
  const map = (row: StoredFinding): DentalFinding => ({ id: row.id, tooth: row.tooth, surfaces: row.surfaces, condition: row.condition,
    status: row.status, notes: row.notes, date: row.date, dentist: row.recorded_by === profile.memberId ? profile.name : row.recorded_name });
  const add = async (draft: FindingDraft) => {
    if (lock.current || !current || current.error || !canClinical) throw new Error('Carga el odontograma antes de guardar.');
    const validation = validateFinding(draft); if (validation) throw new Error(validation);
    lock.current = true; setSaving(true);
    try {
      const saved = await addDentalFinding(findingPayload(clinic.id,patientId,draft));
      if (active.current) setSnapshot(previous => ({ attempt, error: '', rows: [saved,...(previous?.rows ?? []).filter(row => row.id !== saved.id)]
        .sort((a,b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at) || a.id.localeCompare(b.id)) }));
      return map(saved);
    } catch (error) { throw new Error(dentalError(error)); }
    finally { lock.current = false; if (active.current) setSaving(false); }
  };
  if (!canClinical) return <Text style={themeStyle(s.text)}>Tu rol no tiene acceso al odontograma.</Text>;
  return <View style={themeStyle({ gap: 16 })}>
    {!current && <Text accessibilityLiveRegion="polite" style={themeStyle(s.text)}>Cargando odontograma…</Text>}
    {!!current?.error && <Text accessibilityRole="alert" style={themeStyle([s.text,{ color: appColor('#BE123C') }])}>{current.error}</Text>}
    {current && !current.error && <PatientOdontogram key={`${patientId}-${attempt}`} findings={current.rows.map(map)} onAdd={add} />}
    <Pressable accessibilityRole="button" accessibilityLabel="Descartar cambios y recargar odontograma" disabled={saving || !current} onPress={() => { if (!lock.current) setAttempt(value => value + 1); }} style={themeStyle(s.reload)}><Text style={themeStyle(s.link)}>Descartar y recargar</Text></Pressable>
  </View>;
}
const s = StyleSheet.create({ text: { fontFamily: 'Inter',fontSize: 12,lineHeight: 20,color: appColor('#71717A') }, reload: { alignSelf: 'flex-start',minHeight: 44,justifyContent: 'center',paddingHorizontal: 12,borderRadius: 8,borderWidth: 1,borderColor: appColor('#E4E4E7','border') },link: { fontFamily: 'Inter',fontSize: 12,color: appColor('#6D5DFB') } });
