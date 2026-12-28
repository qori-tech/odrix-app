import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { AccountProfile } from './account-model';
import { accountInitials } from './account-model';
import { ClinicalFormField } from './clinical-form-field';
import { MobilePageHeader } from './mobile-page-header';
import { MobileButton, MobileChips, mobilePalette as C } from './mobile-ui';
import { useNativeTheme } from './native-theme';

type Props = {
  profile: AccountProfile;
  name: string; phone: string; photo?: string; theme: AccountProfile['theme'];
  notifications: AccountProfile['notifications'];
  busy: boolean; dirty: boolean; error: string; notice: { error: boolean; text: string } | null;
  accountMenu?: ReactNode;
  onName: (value: string) => void; onPhone: (value: string) => void;
  onTheme: (value: AccountProfile['theme']) => void;
  onNotification: (key: keyof AccountProfile['notifications'], value: boolean) => void;
  onToggleTheme: () => void; onSave: () => void; onDiscard: () => void; onReload: () => void;
  onPassword: () => void; onEmail: () => void;
};
const TABS = [{ key: 'profile', label: 'Perfil' }, { key: 'notifications', label: 'Avisos' }, { key: 'security', label: 'Acceso' }] as const;
const THEMES = [{ key: 'light', label: 'Claro' }, { key: 'dark', label: 'Oscuro' }, { key: 'system', label: 'Sistema' }] as const;
const NOTIFICATIONS = [
  { key: 'citas', label: 'Recordatorios de citas', icon: 'calendar-outline' },
  { key: 'agenda', label: 'Cambios en la agenda', icon: 'time-outline' },
  { key: 'pacientes', label: 'Nuevos pacientes', icon: 'people-outline' },
  { key: 'equipo', label: 'Actividad del equipo', icon: 'briefcase-outline' },
] as const;

/** Presentation only: persistence and validation remain in the account screen. */
export function MobileAccount(props: Props) {
  const { themeStyle: ts, themeColor: tc, dark } = useNativeTheme();
  const [tab, setTab] = useState<'profile' | 'notifications' | 'security'>('profile');
  const themeLabel = dark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';
  return <KeyboardAvoidingView style={ts(s.screen)} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={ts(s.content)}>
      <MobilePageHeader title="Mi cuenta" actions={<>
        <Pressable accessibilityRole="button" accessibilityLabel={themeLabel} accessibilityState={{ disabled: props.busy || !!props.error }} disabled={props.busy || !!props.error} onPress={props.onToggleTheme} style={({ pressed }) => ts([s.themeToggle, pressed && s.pressed, props.busy && s.disabled])}>
          {props.busy ? <ActivityIndicator size="small" color={tc(C.primary)} /> : <Ionicons name={dark ? 'sunny-outline' : 'moon-outline'} size={21} color={tc(C.primary)} />}
        </Pressable>{props.accountMenu}
      </>} />
      <View style={ts(s.identity)}>
        <View style={ts(s.avatar)}>{props.photo ? <Image source={{ uri: props.photo }} accessibilityLabel="Tu foto de perfil" contentFit="cover" style={StyleSheet.absoluteFill} /> : <Text style={ts(s.initials)}>{accountInitials(props.name)}</Text>}</View>
        <View style={s.heroCopy}><Text style={ts(s.name)}>{props.name || 'Mi cuenta'}</Text><Text style={ts(s.email)}>{props.profile.email}</Text></View>
      </View>
      {!!props.error && <View style={ts([s.notice, s.error])}><Ionicons name="alert-circle-outline" size={18} color={tc('#BE123C')} /><Text accessibilityRole="alert" style={ts(s.errorText)}>{props.error}</Text><Pressable accessibilityRole="button" accessibilityLabel="Recargar perfil" disabled={props.busy} onPress={props.onReload} style={s.iconButton}><Ionicons name="refresh" size={20} color={tc('#BE123C')} /></Pressable></View>}
      {props.notice && <View style={ts([s.notice, props.notice.error && s.error])}><Ionicons name={props.notice.error ? 'alert-circle-outline' : 'checkmark-circle-outline'} size={18} color={tc(props.notice.error ? '#BE123C' : C.primary)} /><Text accessibilityLiveRegion="polite" accessibilityRole={props.notice.error ? 'alert' : undefined} style={ts([s.noticeText, props.notice.error && s.errorText])}>{props.notice.text}</Text></View>}
      <MobileChips items={TABS} selected={tab} onSelect={setTab} />
      {tab === 'profile' && <>
        <View style={ts(s.card)}><View style={ts(s.cardHeading)}><Text style={ts(s.sectionTitle)}>Datos personales</Text><Pressable accessibilityRole="button" accessibilityLabel="Descartar y recargar perfil" disabled={props.busy} onPress={props.onReload} style={s.iconButton}><Ionicons name="refresh-outline" size={18} color={tc(C.muted)} /></Pressable></View>
          <ClinicalFormField label="Nombre completo" value={props.name} placeholder="Nombre y apellido" editable={!props.busy} autoComplete="name" onChangeText={props.onName} />
          <ClinicalFormField label="Teléfono" value={props.phone} placeholder="Número de contacto" keyboardType="phone-pad" autoComplete="tel" editable={!props.busy} onChangeText={props.onPhone} />
          <Text style={ts(s.helper)}>Puedes cambiar tu foto desde la web.</Text>
        </View>
        <View style={ts(s.card)}><View style={ts(s.cardHeading)}><Text style={ts(s.sectionTitle)}>Apariencia</Text><Ionicons name={dark ? 'moon-outline' : 'sunny-outline'} size={17} color={tc(C.primary)} /></View><MobileChips items={THEMES} selected={props.theme} onSelect={value => { if (!props.busy) props.onTheme(value); }} /><Text style={ts(s.helper)}>Español · Los cambios se aplican al guardar.</Text></View>
      </>}
      {tab === 'notifications' && <View style={ts(s.card)}><Text style={ts(s.sectionTitle)}>Tus notificaciones</Text><Text style={ts(s.helper)}>Elige qué avisos ver en la campana.</Text>{NOTIFICATIONS.map(item => <View key={item.key} style={ts(s.notification)}><View style={ts(s.rowIcon)}><Ionicons name={item.icon} size={18} color={tc(C.primary)} /></View><Text style={ts([s.rowLabel, { flex: 1 }])}>{item.label}</Text><Switch accessibilityLabel={item.label} disabled={props.busy} value={props.notifications[item.key]} onValueChange={value => props.onNotification(item.key, value)} trackColor={{ false: tc('#E4E4E7', 'border'), true: C.primary }} thumbColor="#FFFFFF" /></View>)}</View>}
      {tab === 'security' && <View style={ts(s.card)}><Text style={ts(s.sectionTitle)}>Acceso y seguridad</Text><AccessRow title="Correo de acceso" detail={props.profile.email} icon="mail-outline" disabled={props.busy} onPress={props.onEmail} /><AccessRow title="Cambiar contraseña" detail="Protege el acceso a tu cuenta" icon="lock-closed-outline" disabled={props.busy} onPress={props.onPassword} /></View>}
    </ScrollView>
    {props.dirty && <View style={ts(s.saveBar)}><View style={ts(s.saveHeading)}><Text style={ts(s.helper)}>Cambios sin guardar</Text><Pressable accessibilityRole="button" disabled={props.busy} onPress={props.onDiscard} style={s.discard}><Text style={ts(s.discardText)}>Descartar</Text></Pressable></View><MobileButton label={props.busy ? 'Guardando…' : 'Guardar cambios'} icon="checkmark" disabled={props.busy || !!props.error} onPress={props.onSave} /></View>}
  </KeyboardAvoidingView>;
}
function AccessRow({ title, detail, icon, disabled, onPress }: { title: string; detail: string; icon: keyof typeof Ionicons.glyphMap; disabled: boolean; onPress: () => void }) {
  const { themeStyle: ts, themeColor: tc } = useNativeTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress} style={({ pressed }) => ts([s.accessRow, pressed && s.pressed])}><View style={ts(s.rowIcon)}><Ionicons name={icon} size={19} color={tc(C.primary)} /></View><View style={s.identityCopy}><Text style={ts(s.rowLabel)}>{title}</Text><Text style={ts(s.helper)}>{detail}</Text></View><Ionicons name="chevron-forward" size={17} color={tc(C.muted)} /></Pressable>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.canvas }, content: { padding: 18, gap: 18, paddingBottom: 28 }, themeToggle: { width: 44, height: 44, borderRadius: 15, backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' },
  identity: { padding: 18, gap: 14, flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderWidth: 1, borderColor: C.border, borderRadius: 22 }, avatar: { width: 64, height: 64, borderRadius: 22, overflow: 'hidden', backgroundColor: C.pale, alignItems: 'center', justifyContent: 'center' }, initials: { fontSize: 26, fontWeight: '700', color: C.primary }, heroCopy: { flex: 1, minWidth: 0, gap: 5 }, identityCopy: { flex: 1, minWidth: 0, gap: 5 }, name: { fontSize: 19, lineHeight: 25, fontWeight: '700', color: C.ink, textAlign: 'left' }, email: { fontSize: 12, lineHeight: 18, color: C.muted, textAlign: 'left' }, 
  card: { borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, borderRadius: 18, padding: 16, gap: 16 }, cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }, sectionTitle: { fontSize: 14, fontWeight: '600', color: C.ink }, helper: { fontSize: 11, lineHeight: 17, color: C.muted }, iconButton: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  notification: { minHeight: 52, flexDirection: 'row', gap: 10, alignItems: 'center' }, rowIcon: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: C.pale }, rowLabel: { fontSize: 12, lineHeight: 18, fontWeight: '500', color: C.ink }, accessRow: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 66 },
  saveBar: { paddingHorizontal: 18, paddingBottom: 12, backgroundColor: C.surface, borderTopWidth: 1, borderColor: C.border }, saveHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }, discard: { minHeight: 44, justifyContent: 'center' }, discardText: { fontSize: 11, fontWeight: '600', color: C.primary }, notice: { flexDirection: 'row', alignItems: 'center', padding: 12, gap: 8, backgroundColor: C.pale, borderRadius: 13 }, noticeText: { flex: 1, fontSize: 12, lineHeight: 18, color: C.primary }, error: { backgroundColor: '#FFF0F1' }, errorText: { flex: 1, color: '#BE123C', fontSize: 12, lineHeight: 18 }, pressed: { opacity: 0.65 }, disabled: { opacity: 0.5 },
});
