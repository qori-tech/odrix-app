import { appColor } from '@/components/app-colors';
export const MEMBER_AVAILABILITY = {
  disponible: { label: 'Disponible', dot: appColor('#16A34A', 'text'), tint: appColor('#DCFCE7', 'surface'), color: appColor('#15803D', 'text') },
  consulta: { label: 'En consulta', dot: appColor('#6D5DFB', 'text'), tint: appColor('#EEECFF', 'surface'), color: appColor('#4B3BDB', 'text') },
  ausente: { label: 'Ausente', dot: appColor('#A1A1AA', 'text'), tint: appColor('#F1F1F3', 'surface'), color: appColor('#52525B', 'text') },
} as const;
export type TeamMember = { id: string; name: string; initials: string; role: string; patients: number; appointments: number; availability: keyof typeof MEMBER_AVAILABILITY; canAttend: boolean; email?: string; phone?: string; revision?: number; isOwner?: boolean; accessRoleId?: string; membershipCreatedAt?: string; accessRevision?: number; metricsPending?: boolean };
export type MemberDraft = { name: string; role: string; email: string; phone: string; availability: TeamMember['availability']; canAttend: boolean };
export const normalizeMember = (value: string) => value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('es');
export function validateMember(draft: MemberDraft, members: TeamMember[]) {
  if (draft.name.trim().length < 3) return 'Escribe el nombre completo del miembro.';
  if (!draft.role.trim()) return 'Indica su especialidad o cargo.';
  if (members.some(member => normalizeMember(member.name) === normalizeMember(draft.name))) return 'Ya existe un miembro con este nombre. Añade otro apellido para distinguirlo.';
  const email = draft.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Introduce un correo electrónico válido.';
  if (email && members.some(member => member.email?.trim().toLowerCase() === email.toLowerCase())) return 'Este correo ya pertenece a otro miembro.';
  if (draft.phone.trim() && (!/^[+\d\s().-]+$/.test(draft.phone.trim()) || draft.phone.replace(/\D/g, '').length < 7 || draft.phone.replace(/\D/g, '').length > 15)) return 'Revisa el teléfono: debe tener entre 7 y 15 dígitos.';
  return '';
}
export function createMember(draft: MemberDraft): TeamMember {
  const name = draft.name.trim().replace(/\s+/g, ' ');
  const parts = name.split(' ');
  return { id: `member-${Date.now()}-${Math.random().toString(36).slice(2)}`, name, initials: `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toLocaleUpperCase('es'), role: draft.role.trim(), email: draft.email.trim().toLowerCase(), phone: draft.phone.trim(), availability: draft.availability, canAttend: draft.canAttend, patients: 0, appointments: 0 };
}
export const DEMO_TEAM: TeamMember[] = [
  { id: 'member-ca', name: 'Carla Aguirre', initials: 'CA', role: 'Odontóloga general', patients: 128, appointments: 6, availability: 'disponible', canAttend: true },
  { id: 'member-lm', name: 'Luis Medina', initials: 'LM', role: 'Ortodoncista', patients: 94, appointments: 4, availability: 'consulta', canAttend: true },
  { id: 'member-at', name: 'Ana Torres', initials: 'AT', role: 'Endodoncista', patients: 71, appointments: 3, availability: 'disponible', canAttend: true },
  { id: 'member-ps', name: 'Pedro Salas', initials: 'PS', role: 'Cirujano maxilofacial', patients: 52, appointments: 0, availability: 'ausente', canAttend: true },
  { id: 'member-mg', name: 'Marta Gil', initials: 'MG', role: 'Higienista dental', patients: 143, appointments: 7, availability: 'disponible', canAttend: true },
  { id: 'member-rv', name: 'Rocío Vera', initials: 'RV', role: 'Recepción', patients: 0, appointments: 0, availability: 'consulta', canAttend: false },
  { id: 'member-ic', name: 'Iván Cruz', initials: 'IC', role: 'Odontopediatra', patients: 86, appointments: 5, availability: 'disponible', canAttend: true },
  { id: 'member-nr', name: 'Nadia Rojas', initials: 'NR', role: 'Asistente dental', patients: 0, appointments: 2, availability: 'ausente', canAttend: false },
];
