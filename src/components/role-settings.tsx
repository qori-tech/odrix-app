import { useNativeTheme } from '@/components/native-theme';
import { withMobileStyles, mobileColumnBasis } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useRef, useState } from 'react';
import { createServiceId } from '@/lib/services-model';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';
import { useClinicStore } from './clinic-store';
import { emptyPermissions, ROLE_PERMISSIONS, validateRole, type ClinicRole, type RolePermissions } from './role-model';

export function RoleSettings() {
  const { themeStyle, themeColor } = useNativeTheme();
  const { roles, accessMembers: members, memberRoles, rolesLoading, rolesError, canManageRoles, saveRole, assignRole, reloadRoles } = useClinicStore();
  const [selectedId, setSelectedId] = useState('');
  const [drafts, setDrafts] = useState<Record<string, RolePermissions>>({});
  const [editor, setEditor] = useState<{ role?: ClinicRole } | null>(null);
  const [assignment, setAssignment] = useState<{ memberId: string; roleId: string; revision: number } | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(''); const pending = useRef(false);
  const role = roles.find(item => item.id === selectedId) ?? roles[0];
  const permissions = role ? drafts[role.id] ?? role.permissions : emptyPermissions();
  const dirty = !!role && JSON.stringify(permissions) !== JSON.stringify(role.permissions);
  const protectedRole = !!role?.protected;
  const disabled = rolesLoading || !!rolesError || !canManageRoles;
  const run = async (operation: () => Promise<unknown>, success: () => void) => { if (pending.current) return; pending.current = true; setMessage(''); setError(''); try { await operation(); success(); } catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo guardar.'); } finally { pending.current = false; } };
  const clearDraft = (id: string) => setDrafts(current => { const next = { ...current }; delete next[id]; return next; });
  const assignmentMember = members.find(member => member.id === assignment?.memberId);
  return <View style={themeStyle(s.section)}>
    <View style={themeStyle(s.heading)}><Text style={themeStyle(s.noticeText)}>{canManageRoles ? 'Los cambios se aplican a las cuentas reales de la clínica.' : 'Solo el propietario puede cambiar los accesos.'}</Text><Action label="Descartar y recargar roles" disabled={rolesLoading || !!editor || !!assignment} onPress={() => { setDrafts({}); setMessage(''); setError(''); void reloadRoles(); }} /></View>
    {rolesLoading && <Text accessibilityLiveRegion="polite" style={themeStyle(s.caption)}>Consultando roles…</Text>}
    {!!(error || rolesError) && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{error || rolesError}</Text>}
    {!!message && <Text accessibilityLiveRegion="polite" style={themeStyle(s.success)}>{message}</Text>}
    {!!role && <View style={themeStyle(s.grid)}>
      <View style={themeStyle([s.card, { flexBasis: mobileColumnBasis(360) }])}>
        <View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>Roles</Text><Text style={themeStyle(s.caption)}>{roles.length} roles</Text></View>
        <View style={themeStyle({ gap: 8 })}>{roles.map(item => {
          const count = members.filter(member => memberRoles[member.id] === item.id).length;
          return <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`Seleccionar rol ${item.name}`} accessibilityState={{ selected: item.id === role.id }} onPress={() => { setSelectedId(item.id); setMessage(''); }} style={themeStyle(({ hovered }) => [s.role, hovered && s.hover, item.id === role.id && s.roleActive])}><View style={themeStyle([s.roleIcon, item.id === role.id && { backgroundColor: appColor('#E8E3FF', 'surface') }])}><Ionicons name={item.id === 'admin' ? 'shield-checkmark-outline' : 'person-outline'} size={18} color={themeColor(appColor('#6D5DFB', 'text'))} /></View><View style={themeStyle({ flex: 1, gap: 4 })}><Text style={themeStyle(s.roleName)}>{item.name}</Text>{!!item.description && <Text style={themeStyle(s.caption)}>{item.description}</Text>}</View><View style={themeStyle(s.count)}><Text style={themeStyle(s.countText)}>{count}</Text></View><Ionicons name="chevron-forward" size={14} color={themeColor(appColor('#A1A1AA', 'text'))} /></Pressable>;
        })}</View>
        <View style={themeStyle({ marginTop: 'auto', alignItems: 'flex-start' })}><Action label="Nuevo rol" icon="add" primary disabled={disabled} onPress={() => { setEditor({}); setMessage(''); }} /></View>
      </View>
      <View style={themeStyle([s.card, { flexBasis: mobileColumnBasis(440) }])}>
        <View style={themeStyle(s.heading)}><View style={themeStyle({ flex: 1, gap: 5 })}><Text style={themeStyle(s.title)}>{role.name}</Text><Text style={themeStyle(s.caption)}>{Object.values(permissions).filter(Boolean).length} de {ROLE_PERMISSIONS.length} permisos</Text></View><Action label="Editar rol" icon="create-outline" disabled={protectedRole || disabled} onPress={() => setEditor({ role: { ...role, permissions: { ...permissions } } })} /></View>
        <PermissionList permissions={permissions} disabled={protectedRole || disabled} onChange={value => { setDrafts(current => ({ ...current, [role.id]: value })); setMessage(''); }} />
        {protectedRole ? <Text style={themeStyle(s.caption)}>El rol del propietario está protegido.</Text> : <View style={themeStyle(s.heading)}><Text style={themeStyle(s.caption)}>{dirty ? 'Cambios sin guardar' : 'Permisos guardados'}</Text><View style={themeStyle(s.actions)}><Action label="Restablecer" disabled={!dirty || disabled} onPress={() => clearDraft(role.id)} /><Action label="Guardar permisos" icon="checkmark" primary disabled={!dirty || disabled} onPress={() => void run(() => saveRole({ ...role, permissions: { ...permissions } }), () => { clearDraft(role.id); setMessage(`Permisos de ${role.name} guardados.`); })} /></View></View>}
      </View>
      <View style={themeStyle([s.card, { flexBasis: mobileColumnBasis('100%') }])}>
        <View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>Roles del equipo</Text><Text style={themeStyle(s.caption)}>{members.length} miembros</Text></View>
        {members.map(member => {
          const assigned = roles.find(item => item.id === memberRoles[member.id]);
          const current = member.is_owner;
          return <View key={member.id} style={themeStyle(s.memberRow)}><View style={themeStyle(s.avatar)}><Text style={themeStyle(s.initials)}>{member.initials}</Text></View><View style={themeStyle({ flex: 1, gap: 4 })}><Text style={themeStyle(s.roleName)}>{member.name}{current ? ' · Propietario' : ''}</Text><Text style={themeStyle(s.caption)}>{member.role}</Text></View><Action label={assigned?.name ?? 'Sin rol'} accessibilityLabel={`Asignar rol a ${member.name}`} icon={current ? 'lock-closed-outline' : 'chevron-down'} disabled={current || disabled} onPress={() => setAssignment({ memberId: member.id, roleId: assigned?.id ?? '', revision: member.revision })} /></View>;
        })}
      </View>
    </View>}
    {!role && !rolesLoading && !rolesError && <View style={themeStyle(s.card)}><Text style={themeStyle(s.caption)}>No hay roles disponibles.</Text><Action label="Nuevo rol" disabled={disabled} onPress={() => setEditor({})} /></View>}
    {editor && <RoleEditor role={editor.role} roles={roles} onClose={() => setEditor(null)} onSave={async value => { await saveRole(value); setSelectedId(value.id); clearDraft(value.id); setEditor(null); setMessage(`Rol ${value.name} guardado.`); }} />}
    <Modal visible={!!assignment} transparent animationType="fade" onRequestClose={() => { if (!rolesLoading) setAssignment(null); }}><View style={themeStyle(s.overlay)}><View accessibilityViewIsModal style={themeStyle(s.sheet)}>
      <View style={themeStyle(s.modalHeader)}><View style={themeStyle({ gap: 5, flex: 1 })}><Text style={themeStyle(s.modalTitle)}>Asignar rol</Text><Text style={themeStyle(s.caption)}>{assignmentMember?.name}</Text></View><Close label="Cerrar asignación de rol" onPress={() => { if (!rolesLoading) setAssignment(null); }} /></View>
      {!!error && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{error}</Text>}
      <ScrollView style={themeStyle({ flexShrink: 1 })} contentContainerStyle={themeStyle(s.modalBody)}>
        {roles.map(item => <Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={`Asignar ${item.name}`} disabled={rolesLoading} aria-checked={assignment?.roleId === item.id} accessibilityState={{ checked: assignment?.roleId === item.id }} onPress={() => { setError(''); setAssignment(current => current ? { ...current, roleId: item.id } : null); }} style={themeStyle([s.role, assignment?.roleId === item.id && s.roleActive])}><Ionicons name={assignment?.roleId === item.id ? 'radio-button-on' : 'radio-button-off'} size={20} color={themeColor(appColor('#6D5DFB', 'text'))} /><View style={themeStyle({ flex: 1, gap: 4 })}><Text style={themeStyle(s.roleName)}>{item.name}</Text>{!!item.description && <Text style={themeStyle(s.caption)}>{item.description}</Text>}</View></Pressable>)}
      </ScrollView>
      <View style={themeStyle(s.modalFooter)}><Action label="Cancelar" disabled={rolesLoading} onPress={() => setAssignment(null)} /><Action label={rolesLoading ? 'Guardando…' : 'Guardar asignación'} primary icon="checkmark" disabled={disabled} onPress={() => { if (!assignment || assignmentMember?.is_owner || !roles.some(item => item.id === assignment.roleId)) return; void run(() => assignRole(assignment.memberId,assignment.roleId,assignment.revision), () => { setMessage(`Rol de ${assignmentMember?.name} actualizado.`); setAssignment(null); }); }} /></View>
    </View></View></Modal>
  </View>;
}

function RoleEditor({ role, roles, onClose, onSave }: { role?: ClinicRole; roles: ClinicRole[]; onClose: () => void; onSave: (role: ClinicRole) => Promise<void> }) {
  const { themeStyle } = useNativeTheme();
  const [draft, setDraft] = useState<ClinicRole>(() => role ? { ...role, permissions: { ...role.permissions } } : { id: createServiceId(), name: '', description: '', permissions: emptyPermissions() });
  const [error, setError] = useState('');
  const [busy,setBusy]=useState(false);const pending=useRef(false);const close=()=>{if(!pending.current)onClose();};
  const save=async()=>{if(pending.current)return;const validation=validateRole(draft,roles);if(validation){setError(validation);return;}pending.current=true;setBusy(true);setError('');try{await onSave({...draft,name:draft.name.trim().replace(/\s+/g,' '),description:draft.description.trim()});}catch(failure){setError(failure instanceof Error?failure.message:'No se pudo guardar.');}finally{pending.current=false;setBusy(false);}};
  return <Modal visible transparent animationType="fade" onRequestClose={close}><View style={themeStyle(s.overlay)}><View accessibilityViewIsModal style={themeStyle(s.sheet)}>
    <View style={themeStyle(s.modalHeader)}><Text accessibilityRole="header" style={themeStyle(s.modalTitle)}>{role ? 'Editar rol' : 'Nuevo rol'}</Text><Close label="Cerrar edición de rol" onPress={close} /></View>
    <ScrollView style={themeStyle({ flexShrink: 1 })} contentContainerStyle={themeStyle(s.modalBody)} keyboardShouldPersistTaps="handled">
      <Field autoFocus readOnly={busy} maxLength={60} label="Nombre del rol *" placeholder="Ej. Coordinación" value={draft.name} onChangeText={value => { setDraft(current => ({ ...current, name: value })); setError(''); }} />
      <Field readOnly={busy} maxLength={160} label="Descripción" placeholder="Responsabilidades del rol" value={draft.description} onChangeText={value => setDraft(current => ({ ...current, description: value }))} />
      <Text style={themeStyle(s.title)}>Permisos</Text><PermissionList permissions={draft.permissions} disabled={busy} onChange={permissions => setDraft(current => ({ ...current, permissions }))} />
    </ScrollView>
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}
    <View style={themeStyle(s.modalFooter)}><Action label="Cancelar" disabled={busy} onPress={close} /><Action label={busy?'Guardando…':'Guardar rol'} primary icon="checkmark" disabled={busy} onPress={()=>void save()} /></View>
  </View></View></Modal>;
}
function PermissionList({ permissions, onChange, disabled = false }: { permissions: RolePermissions; onChange: (permissions: RolePermissions) => void; disabled?: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <View>{ROLE_PERMISSIONS.map(item => <Pressable key={item.key} accessibilityRole="switch" accessibilityLabel={`Permiso ${item.label}`} aria-checked={permissions[item.key]} accessibilityState={{ checked: permissions[item.key], disabled }} disabled={disabled} onPress={() => onChange({ ...permissions, [item.key]: !permissions[item.key] })} style={themeStyle(({ hovered }) => [s.permission, hovered && !disabled && s.hover])}><View style={themeStyle(s.permissionIcon)}><Ionicons name={item.icon} size={17} color={themeColor(appColor('#92929F', 'text'))} /></View><View style={themeStyle({ flex: 1, gap: 4 })}><Text style={themeStyle(s.roleName)}>{item.label}</Text><Text style={themeStyle(s.caption)}>{item.description}</Text></View><View style={themeStyle([s.switch, permissions[item.key] && s.switchOn, disabled && { opacity: 0.5 }])}><View style={themeStyle([s.knob, permissions[item.key] && { alignSelf: 'flex-end' }])} /></View></Pressable>)}</View>;
}
function Action({ label, accessibilityLabel, icon, primary, disabled, onPress }: { label: string; accessibilityLabel?: string; icon?: keyof typeof Ionicons.glyphMap; primary?: boolean; disabled?: boolean; onPress: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme(); return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={themeStyle(({ hovered }) => [s.button, primary && s.primary, hovered && !disabled && { backgroundColor: primary ? appColor('#5C4BF0', 'surface') : appColor('#EEECFF', 'surface') }, disabled && { opacity: 0.45 }])}>{icon && <Ionicons name={icon} size={15} color={themeColor(primary ? appColor('#FFFFFF', 'text') : appColor('#6D5DFB', 'text'))} />}<Text style={themeStyle([s.buttonText, primary && { color: appColor('#FFFFFF', 'text') }])}>{label}</Text></Pressable>; }
function Close({ label, onPress }: { label: string; onPress: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme(); return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={themeStyle(s.close)}><Ionicons name="close" size={22} color={themeColor(appColor('#71717A', 'text'))} /></Pressable>; }
const baseStyles = StyleSheet.create({
  section: { width: '100%', maxWidth: 1440, gap: 18 }, notice: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', paddingVertical: 8 }, noticeText: { flexShrink: 1, fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') }, success: { fontFamily: 'Inter', fontSize: 12, color: appColor('#15803D', 'text') }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 24, alignItems: 'stretch' }, card: { flexGrow: 1, flexShrink: 1, minWidth: 0, backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 16, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), padding: 24, gap: 18 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { fontFamily: 'Inter', fontSize: 15, fontWeight: '600', color: appColor('#18181B', 'text') }, caption: { fontFamily: 'Inter', fontSize: 10, lineHeight: 16, color: appColor('#92929F', 'text') }, role: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, minHeight: 60, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 10 }, hover: { backgroundColor: appColor('#FAF9FE', 'surface') }, roleActive: { backgroundColor: appColor('#F6F4FF', 'surface'), borderColor: appColor('#BDB5FF', 'border') }, roleIcon: { width: 34, height: 34, borderRadius: 10, backgroundColor: appColor('#F4F3F8', 'surface'), alignItems: 'center', justifyContent: 'center' }, roleName: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#18181B', 'text') }, count: { minWidth: 22, height: 22, paddingHorizontal: 5, backgroundColor: appColor('#F0EEF7', 'surface'), borderRadius: 6, alignItems: 'center', justifyContent: 'center' }, countText: { fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text') },
  permission: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 60, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: appColor('#F0F0F3', 'border'), borderRadius: 6 }, permissionIcon: { width: 24, alignItems: 'center' }, switch: { width: 34, height: 20, padding: 2, borderRadius: 10, backgroundColor: appColor('#D4D4D8', 'surface') }, switchOn: { backgroundColor: appColor('#6D5DFB', 'surface') }, knob: { width: 16, height: 16, borderRadius: 8, backgroundColor: appColor('#FFFFFF', 'surface') }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, button: { minHeight: 38, paddingHorizontal: 12, borderRadius: 8, backgroundColor: appColor('#F4F3F9', 'surface'), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, primary: { backgroundColor: appColor('#6D5DFB', 'surface') }, buttonText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#6D5DFB', 'text') }, memberRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: appColor('#F0F0F3', 'border') }, avatar: { width: 34, height: 34, borderRadius: 12, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center' }, initials: { fontFamily: 'Inter', fontSize: 10, fontWeight: '600', color: appColor('#6D5DFB', 'text') },
  overlay: { flex: 1, padding: 20, backgroundColor: 'rgba(24,24,39,0.35)', alignItems: 'center', justifyContent: 'center' }, sheet: { width: '100%', maxWidth: 600, maxHeight: '92%', backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 20, overflow: 'hidden' }, modalHeader: { padding: 24, borderBottomWidth: 1, borderBottomColor: appColor('#EDEDF2', 'border'), flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, modalTitle: { fontFamily: 'Inter', fontSize: 22, fontWeight: '600', color: appColor('#18181B', 'text'), letterSpacing: -0.5 }, close: { width: 36, height: 36, borderRadius: 10, backgroundColor: appColor('#F8F9FC', 'surface'), alignItems: 'center', justifyContent: 'center' }, modalBody: { padding: 24, gap: 16 }, modalFooter: { padding: 20, borderTopWidth: 1, borderTopColor: appColor('#EDEDF2', 'border'), flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'flex-end' }, error: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#BE123C', 'text'), paddingHorizontal: 24, paddingTop: 12 },
});

const s = withMobileStyles(baseStyles, {
  section: { gap: 16 }, grid: { flexDirection: 'column', flexWrap: 'nowrap', gap: 14 }, card: { flexBasis: 'auto', flexGrow: 0, minWidth: 0, width: '100%', padding: 16, borderRadius: 16, borderColor: '#ECECF1', gap: 12 }, title: { fontSize: 15 }, caption: { fontSize: 11, lineHeight: 17 }, role: { minHeight: 52, borderRadius: 13 }, roleName: { fontSize: 12 }, permission: { minHeight: 56, paddingHorizontal: 10 }, button: { minHeight: 44, borderRadius: 12 }, buttonText: { fontSize: 11 }, memberRow: { flexWrap: 'wrap', minHeight: 52 },
  overlay: { padding: 10 }, sheet: { maxHeight: '94%', borderRadius: 22 }, modalHeader: { padding: 16 }, modalTitle: { fontSize: 19 }, close: { width: 44, height: 44 }, modalBody: { padding: 16 }, modalFooter: { padding: 16 },
});
