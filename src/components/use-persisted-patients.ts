import { useEffect, useRef, useState } from 'react';
import { listPatients, listPatientReasons, savePatient } from '@/lib/patient-repository';
import { patientError, patientInitials, patientPayload, patientFullName, type StoredPatient } from '@/lib/patient-model';
import { useActiveClinic } from './clinic-access';
import { useAuth } from './auth-provider';
import { accountProfileForUser } from './account-model';
import type { BoardPatient } from './patient-board';
import type { Profile } from './patient-clinical-sections';

export function usePersistedPatients() {
  const { clinic, roles, memberships } = useActiveClinic();
  const { session } = useAuth();
  const userId = session?.user.id;
  const owner = clinic.owner_id === userId;
  const role = roles.find(item => item.id === memberships.find(member => member.user_id === userId)?.role_id);
  const canManagePatients = owner || !!role?.permissions.includes('pacientes');
  const canClinical = canManagePatients && (owner || !!role?.permissions.includes('tratamientos'));
  const ownName = session ? accountProfileForUser(session.user).name : 'Mi cuenta';
  const [patients, setPatients] = useState<BoardPatient[]>([]);
  const [patientsLoading, setLoading] = useState(true);
  const [patientsError, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [savingPatientIds, setSaving] = useState<string[]>([]);
  const mounted = useRef(false);
  const pending = useRef(new Set<string>());
  const map = (row: StoredPatient, reason = ''): BoardPatient => ({
    id: row.id, updatedAt: row.updated_at, requestKey: row.request_key, assignedUserId: row.assigned_user_id ?? undefined,
    name: row.name, initials: patientInitials(row.name), status: row.stage,
    treatment: 'Sin tratamiento registrado', lastVisit: 'Sin visitas registradas', nextVisit: 'Sin confirmar',
    dentist: row.assigned_user_id ? row.assigned_user_id === userId ? ownName : 'Profesional asignado' : 'Sin asignar',
    dentistInitials: row.assigned_user_id === userId ? patientInitials(ownName) : '—',
    profile: { firstName:row.first_name??undefined,lastName:row.last_name??undefined,document: row.document, birth: row.birth ?? '', phone: row.phone, email: row.email, emergency: row.emergency, reason },
  });
  // Selection/identity changes remount ClinicProvider. Ignore late reads on unmount.
  useEffect(() => {
    let active = true; mounted.current = true;
    void (async () => {
      try {
        if (!canManagePatients) return;
        const [rows, reasons] = await Promise.all([listPatients(clinic.id), canClinical ? listPatientReasons(clinic.id) : Promise.resolve({} as Record<string, string>)]);
        if (active) { setPatients(rows.map(row => map(row, reasons[row.id]))); setError(''); }
      } catch (error) { if (active) setError(patientError(error).replace('guardar', 'cargar')); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; mounted.current = false; };
    // The authenticated user and clinic are fixed for this provider's lifetime.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinic.id, canManagePatients, canClinical, revision]);
  const reloadPatients = () => { if (pending.current.size) return; setLoading(true); setError(''); setRevision(value => value + 1); };
  const persist = async (patient: BoardPatient) => {
    if (!canManagePatients) throw new Error('No tienes permiso para gestionar pacientes.');
    const key = patient.id ?? patient.requestKey;
    if (!key) throw new Error('Vuelve a abrir el formulario del paciente.');
    if (pending.current.has(key)) throw new Error('Hay un cambio de este paciente en curso.');
    pending.current.add(key); setSaving([...pending.current]);
    try {
      const { row, reason } = await savePatient(patientPayload(clinic.id, { ...patient, requestKey: patient.requestKey ?? key }, canClinical));
      const saved = map(row, reason);
      if (mounted.current) setPatients(current => current.some(item => item.id === row.id) ? current.map(item => item.id === row.id ? saved : item) : [saved, ...current]);
      return saved;
    } catch (error) { throw new Error(patientError(error)); }
    finally { pending.current.delete(key); if (mounted.current) setSaving([...pending.current]); }
  };
  const changePatientStage = async (patient: BoardPatient, status: BoardPatient['status']) => {
    try { await persist({ ...patient, status }); if (mounted.current) setError(''); }
    catch (error) { if (mounted.current) setError((error as Error).message); }
  };
  const savePatientProfile = (patient: BoardPatient, profile: Profile) => persist({ ...patient, name:profile.firstName!==undefined&&profile.lastName!==undefined?patientFullName(profile.firstName,profile.lastName):patient.name, profile });
  return { patients, patientsLoading, patientsError, reloadPatients, canManagePatients, canClinical, savingPatientIds,
    createPatient: persist, changePatientStage, savePatientProfile };
}
