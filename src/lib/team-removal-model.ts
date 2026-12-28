import type { TeamMember } from '../components/team-model';
export function canRemoveClinicMember(isOwner: boolean, callerId: string | undefined, member: TeamMember) {
  return isOwner && !!callerId && member.id !== callerId && !member.isOwner;
}
export function teamRemovalPayload(clinicId: string, member: TeamMember) {
  if (!member.membershipCreatedAt || !member.accessRevision) throw new Error('Recarga el equipo. Si el problema continúa, activa la migración 026.');
  return { p_clinic_id: clinicId, p_user_id: member.id, p_membership_created_at: member.membershipCreatedAt, p_expected_access_revision: member.accessRevision };
}
export function teamRemovalError(error: unknown) {
  const code=(error as {code?:string})?.code;
  if (code==='42501') return 'Solo el administrador propietario puede retirar miembros. El propietario está protegido.';
  if (code==='40001') return 'El acceso de este miembro cambió. Recarga el equipo antes de retirarlo.';
  if (['PGRST202','42P01','PGRST205'].includes(code??'')) return 'Falta activar la migración 026 para retirar miembros.';
  return 'No se pudo retirar el acceso. Recarga el equipo y vuelve a intentarlo.';
}
