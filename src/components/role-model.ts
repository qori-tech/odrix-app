export const ROLE_PERMISSIONS = [
  { key: 'agenda', label: 'Agenda', description: 'Crear, editar y cancelar citas.', icon: 'calendar-outline' },
  { key: 'pacientes', label: 'Pacientes', description: 'Gestionar identificación y contactos.', icon: 'people-outline' },
  { key: 'tratamientos', label: 'Tratamientos', description: 'Historia clínica y evolución. Requiere Pacientes.', icon: 'medkit-outline' },
  { key: 'equipo', label: 'Equipo', description: 'Gestionar miembros de la clínica.', icon: 'briefcase-outline' },
  { key: 'pagos', label: 'Pagos', description: 'Registrar presupuestos y abonos.', icon: 'wallet-outline' },
  { key: 'bot', label: 'Bot', description: 'Configurar el asistente.', icon: 'chatbubbles-outline' },
  { key: 'configuracion', label: 'Configuración', description: 'Cambiar los ajustes de la clínica.', icon: 'settings-outline' },
] as const;
export type PermissionKey = (typeof ROLE_PERMISSIONS)[number]['key'];
export type RolePermissions = Record<PermissionKey, boolean>;
export type ClinicRole = { id: string; name: string; description: string; permissions: RolePermissions; revision?: number; protected?: boolean };
export const emptyPermissions = (): RolePermissions => ({ agenda: false, pacientes: false, tratamientos: false, equipo: false, pagos: false, bot: false, configuracion: false });
export const DEMO_ROLES: ClinicRole[] = [
  { id: 'admin', name: 'Administrador', description: 'Acceso completo.', permissions: { agenda: true, pacientes: true, tratamientos: true, equipo: true, pagos: true, bot: true, configuracion: true } },
  { id: 'odontologo', name: 'Odontólogo', description: 'Atención y seguimiento.', permissions: { ...emptyPermissions(), agenda: true, pacientes: true, tratamientos: true } },
  { id: 'recepcion', name: 'Recepción', description: 'Citas, pacientes y pagos.', permissions: { ...emptyPermissions(), agenda: true, pacientes: true, pagos: true } },
  { id: 'asistente', name: 'Asistente', description: 'Acceso a la agenda.', permissions: { ...emptyPermissions(), agenda: true } },
];
export const DEMO_MEMBER_ROLES: Record<string, string> = { 'member-ca': 'admin', 'member-lm': 'odontologo', 'member-at': 'odontologo', 'member-ps': 'odontologo', 'member-mg': 'odontologo', 'member-ic': 'odontologo', 'member-rv': 'recepcion', 'member-nr': 'asistente' };
export function validateRole(role: ClinicRole, roles: ClinicRole[]) {
  const normalize = (value: string) => value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('es');
  if (role.name.trim().length < 3 || role.name.trim().length > 60) return 'Escribe un nombre de entre 3 y 60 caracteres.';
  if (role.description.trim().length > 160) return 'La descripción admite hasta 160 caracteres.';
  if (roles.some(item => item.id !== role.id && normalize(item.name) === normalize(role.name))) return 'Ya existe un rol con este nombre.';
  return '';
}
