import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, type ReactNode } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MobileButton, mobilePalette as C } from './mobile-ui';
import { useNativeTheme } from './native-theme';

export const MOBILE_SETTINGS_SECTIONS = [
  { key: 'clinica', label: 'Clínica', description: 'Identidad, contacto y horarios', icon: 'business-outline' },
  { key: 'servicios', label: 'Servicios', description: 'Catálogo, precios y duración', icon: 'medical-outline' },
  { key: 'agenda', label: 'Agenda', description: 'Duración y margen entre citas', icon: 'calendar-outline' },
  { key: 'notificaciones', label: 'Notificaciones', description: 'Avisos y recordatorios', icon: 'notifications-outline' },
  { key: 'roles', label: 'Permisos', description: 'Acceso y funciones del equipo', icon: 'shield-checkmark-outline' },
  { key: 'ayuda', label: 'Ayuda', description: 'Guía y estado del sistema', icon: 'help-circle-outline' },
] as const;
export type MobileSettingsSection = typeof MOBILE_SETTINGS_SECTIONS[number]['key'];
type Props = {
  selected: MobileSettingsSection | null; header: ReactNode; clinicName: string;
  canManage: boolean; busy: boolean; changed: readonly MobileSettingsSection[];
  onSelect: (value: MobileSettingsSection) => void; onBack: () => void;
  children: ReactNode; save?: { disabled: boolean; busy: boolean; onSave: () => void; onDiscard: () => void };
};
export function MobileSettings({ selected, header, clinicName, canManage, busy, changed, onSelect, onBack, children, save }: Props) {
  const { themeStyle: ts, themeColor: tc } = useNativeTheme();
  useEffect(() => {
    if (!selected) return;
    const listener = BackHandler.addEventListener('hardwareBackPress', () => { if (!busy) onBack(); return true; });
    return () => listener.remove();
  }, [selected, busy, onBack]);
  const section = MOBILE_SETTINGS_SECTIONS.find(item => item.key === selected);
  return <KeyboardAvoidingView style={ts(s.screen)} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={ts(s.topbar)}>{selected && <Pressable accessibilityRole="button" accessibilityLabel="Volver a Configuración" disabled={busy} onPress={onBack} style={ts(s.back)}><Ionicons name="arrow-back" size={21} color={tc(C.ink)} /></Pressable>}<View style={s.header}>{header}</View></View>
    <ScrollView key={selected ?? 'settings-home'} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={ts(s.content)}>
      {!selected ? <>
        <View style={ts(s.clinic)}><View style={ts(s.clinicIcon)}><Ionicons name="business-outline" size={23} color="#FFFFFF" /></View><View style={s.copy}><Text style={ts(s.clinicName)}>{clinicName || 'Tu clínica'}</Text><Text style={ts(s.clinicSubtitle)}>{canManage ? 'Administración de la clínica' : 'Consulta de configuración'}</Text></View>{!canManage && <Ionicons name="lock-closed-outline" size={16} color="#FFFFFF" />}</View>
        <Text style={ts(s.groupTitle)}>CLÍNICA Y ATENCIÓN</Text>
        <View style={ts(s.group)}>{MOBILE_SETTINGS_SECTIONS.slice(0, 3).map(item => <SettingsRow key={item.key} item={item} pending={changed.includes(item.key)} disabled={busy} onPress={() => onSelect(item.key)} />)}</View>
        <Text style={ts(s.groupTitle)}>ADMINISTRACIÓN</Text>
        <View style={ts(s.group)}>{MOBILE_SETTINGS_SECTIONS.slice(3, 5).map(item => <SettingsRow key={item.key} item={item} pending={changed.includes(item.key)} disabled={busy} onPress={() => onSelect(item.key)} />)}</View>
        <View style={ts(s.group)}><SettingsRow item={MOBILE_SETTINGS_SECTIONS[5]} pending={false} disabled={busy} onPress={() => onSelect('ayuda')} /></View>
      </> : <>
        <Text style={ts(s.sectionHint)}>{section?.description}</Text>
        {!canManage && selected !== 'ayuda' && <View style={ts(s.readOnly)}><Ionicons name="lock-closed-outline" size={15} color={tc(C.muted)} /><Text style={ts(s.helper)}>Tus permisos determinan qué puedes editar.</Text></View>}
        {children}
      </>}
    </ScrollView>
    {save && <View style={ts(s.saveBar)}><View style={s.saveHeading}><Text style={ts(s.helper)}>Cambios sin guardar</Text><Pressable accessibilityRole="button" disabled={busy} onPress={save.onDiscard} style={s.discard}><Text style={ts(s.link)}>Descartar</Text></Pressable></View><MobileButton icon="checkmark" label={save.busy ? 'Guardando…' : 'Guardar cambios'} disabled={save.disabled} onPress={save.onSave} /></View>}
  </KeyboardAvoidingView>;
}
function SettingsRow({ item, pending, disabled, onPress }: { item: typeof MOBILE_SETTINGS_SECTIONS[number]; pending: boolean; disabled: boolean; onPress: () => void }) {
  const { themeStyle: ts, themeColor: tc } = useNativeTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${item.label}${pending ? ', cambios sin guardar' : ''}`} disabled={disabled} onPress={onPress} style={({ pressed }) => ts([s.row, pressed && s.pressed])}><View style={ts(s.rowIcon)}><Ionicons name={item.icon} size={20} color="#FFFFFF" /></View><View style={s.copy}><Text style={ts(s.rowTitle)}>{item.label}</Text><Text style={ts(s.helper)}>{item.description}</Text></View>{pending && <View accessibilityLabel="Cambios sin guardar" style={ts(s.pending)} />}<Ionicons name="chevron-forward" size={17} color={tc(C.primary)} /></Pressable>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.canvas }, topbar: { paddingHorizontal: 18, paddingTop: 16, paddingBottom: 8, flexDirection: 'row', gap: 8, alignItems: 'center' }, header: { flex: 1, minWidth: 0 }, back: { width: 36, minHeight: 44, justifyContent: 'center', alignItems: 'center' }, content: { padding: 18, gap: 16, paddingBottom: 28 },
  clinic: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, backgroundColor: C.primary, borderRadius: 18 }, clinicIcon: { width: 44, height: 44, borderRadius: 15, backgroundColor: C.primarySoft, alignItems: 'center', justifyContent: 'center' }, copy: { flex: 1, minWidth: 0, gap: 4 }, clinicName: { fontSize: 15, fontWeight: '600', color: '#FFFFFF', lineHeight: 21 }, clinicSubtitle: { fontSize: 11, lineHeight: 17, color: '#F1EFFF' }, helper: { fontSize: 11, lineHeight: 17, color: C.muted }, groupTitle: { fontSize: 10, fontWeight: '600', letterSpacing: 1, color: C.primary, marginTop: 4, paddingHorizontal: 4 }, group: { backgroundColor: C.tintedSurface, borderRadius: 18, borderWidth: 1, borderColor: C.tintedBorder, overflow: 'hidden' }, row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, minHeight: 76 }, rowIcon: { width: 38, height: 38, borderRadius: 13, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' }, rowTitle: { fontSize: 13, fontWeight: '600', lineHeight: 19, color: C.ink }, pending: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.primary }, sectionHint: { fontSize: 12, lineHeight: 18, color: C.primary }, readOnly: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, backgroundColor: C.surface, borderRadius: 12 },
  saveBar: { borderTopWidth: 1, borderColor: C.border, backgroundColor: C.surface, paddingHorizontal: 18, paddingBottom: 12 }, saveHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, discard: { minHeight: 44, justifyContent: 'center' }, link: { fontSize: 11, fontWeight: '600', color: C.primary }, pressed: { opacity: 0.65 },
});
