import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { ClinicContext as Context } from './clinic-context';
import type { User } from '@supabase/supabase-js';
import type { ClinicalData } from './patient-clinical-sections';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { usePersistedClinicSettings } from './use-clinic-settings';
import { SignOutButton } from './sign-out-button';
import { usePersistedAppointments } from './use-persisted-appointments';
import { usePersistedDashboard } from './use-persisted-dashboard';
import { usePersistedServices } from './use-persisted-services';
import { usePersistedTeam } from './use-persisted-team';
import { usePersistedAccount } from './use-persisted-account';
import { useClinicNotifications } from './use-clinic-notifications';
import { useClinicInbox } from './use-clinic-inbox';
import { usePatientAgenda } from './use-patient-agenda';
import { assignedProfessional, nextVisitLabel } from '@/lib/patient-agenda-model';
import { usePersistedRoles } from './use-persisted-roles';
import { usePersistedPatients } from './use-persisted-patients';
import { usePersistedTreatments } from './use-persisted-treatments';
import { usePersistedSessions } from './use-persisted-sessions';

export { useClinicStore } from './clinic-context';

type State<T> = Dispatch<SetStateAction<T>>;
export type ClinicStore = {
  clinicalRecords: Record<string, ClinicalData>; setClinicalRecords: State<Record<string, ClinicalData>>;
} & ReturnType<typeof usePersistedPatients> & ReturnType<typeof usePersistedTreatments> & ReturnType<typeof usePersistedSessions> & ReturnType<typeof usePersistedClinicSettings> & ReturnType<typeof usePersistedServices> & ReturnType<typeof usePersistedRoles> & ReturnType<typeof usePersistedTeam> & ReturnType<typeof usePersistedAppointments> & ReturnType<typeof usePersistedDashboard> & ReturnType<typeof usePersistedAccount> & ReturnType<typeof useClinicNotifications> & ReturnType<typeof useClinicInbox> & ReturnType<typeof usePatientAgenda>;
// Migrated modules use Supabase; remaining demonstration modules stay in memory.
export function ClinicProvider({ children, user }: { children: ReactNode; user?: User }) {
  const settingsStore = usePersistedClinicSettings();
  const notificationStore = useClinicNotifications(settingsStore.canManageSettings);
  const inboxStore = useClinicInbox();
  const roleStore = usePersistedRoles();
  const profileStore = usePersistedAccount();
  const {profile}=profileStore;
  const teamStore = usePersistedTeam(roleStore.reloadRoles);
  const serviceStore = usePersistedServices();
  const agendaStore = usePersistedAppointments();
  const dashboardStore = usePersistedDashboard();
  const patientStore = usePersistedPatients();
  const treatmentStore = usePersistedTreatments(patientStore.canClinical);
  const sessionStore = usePersistedSessions(patientStore.canClinical,user?.id,profile.name);
  const agendaSourceKey = `${patientStore.patients.map(p => p.id).sort().join(',')}:${agendaStore.appointments.map(a => `${a.id}/${a.revision}`).sort().join(',')}`;
  const nextVisitStore = usePatientAgenda(patientStore.canManagePatients && agendaStore.canManageAgenda, agendaSourceKey);
  const linkedPatients = patientStore.patients.map(patient=>{
    const plans=treatmentStore.treatmentPlans[patient.id ?? '']??[];
    const primary=plans.find(plan=>plan.status==='En curso')??plans.find(plan=>plan.status==='Planificado')??plans[0];
    return { ...patient, ...assignedProfessional(patient.assignedUserId, teamStore.members, teamStore.teamLoading, teamStore.teamError), nextVisit: nextVisitLabel(patient.id, nextVisitStore.patientAgenda, agendaStore.canManageAgenda, nextVisitStore.patientAgendaLoading, nextVisitStore.patientAgendaError),treatment: !patientStore.canClinical ? 'Datos de contacto' : treatmentStore.treatmentsLoading ? 'Consultando tratamientos…' : treatmentStore.treatmentsError ? 'Tratamientos no disponibles' : primary?.title??'Sin tratamiento registrado',lastVisit: !patientStore.canClinical?'Información clínica restringida':sessionStore.sessionsLoading?'Consultando atenciones…':sessionStore.sessionsError?'Atenciones no disponibles':sessionStore.entries[patient.id??'']?.[0]?.date??'Sin visitas registradas' };
  });
  const [clinicalRecords, setClinicalRecords] = useState<Record<string, ClinicalData>>({});
  if (!profileStore.profileReady) return <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24,gap:16}}>{profileStore.profileLoading?<ActivityIndicator/>:<><Text accessibilityRole="alert">{profileStore.profileError}</Text><Pressable accessibilityRole="button" onPress={()=>void profileStore.reloadProfile()}><Text>Reintentar perfil</Text></Pressable><SignOutButton/></>}<Text>{profileStore.profileLoading?'Cargando tu perfil…':'Recarga tu perfil para continuar.'}</Text></View>;
  if (!settingsStore.settingsReady) return <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24,gap:16}}>{settingsStore.settingsLoading?<ActivityIndicator/>:<><Text accessibilityRole="alert">{settingsStore.settingsError}</Text><Pressable accessibilityRole="button" onPress={()=>void settingsStore.reloadSettings()}><Text>Reintentar configuración</Text></Pressable><SignOutButton/></>}<Text>{settingsStore.settingsLoading?'Cargando configuración de la clínica…':'La agenda necesita la configuración guardada para continuar.'}</Text></View>;
  return <Context.Provider value={{ ...nextVisitStore, ...inboxStore, ...notificationStore, ...roleStore, ...teamStore, accessMembers: roleStore.accessMembers.map(member=>{const entry=teamStore.members.find(m=>m.id===member.id);return entry?{...member,name:entry.name,initials:entry.initials}:member;}), ...profileStore, ...serviceStore, ...settingsStore, ...agendaStore, ...dashboardStore, ...patientStore, ...treatmentStore, ...sessionStore, patients: linkedPatients, clinicalRecords, setClinicalRecords }}>{!!settingsStore.settingsError&&<Text accessibilityRole="alert">Configuración sin actualizar: {settingsStore.settingsError}</Text>}{children}</Context.Provider>;
}
