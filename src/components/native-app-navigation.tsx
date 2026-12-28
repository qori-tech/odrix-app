import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Stack, usePathname, useRouter, type Href } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClinicStore } from './clinic-store';
import { MobileBottomBar, type MobileTab } from './mobile-bottom-bar';

const shortcuts: { label: string; icon: keyof typeof Ionicons.glyphMap; href: Href }[] = [
  { label: 'Agenda', icon: 'calendar-outline', href: '/agenda' },
  { label: 'Pacientes', icon: 'people-outline', href: '/pacientes' },
  { label: 'Seguimiento', icon: 'pulse-outline', href: '/tratamientos' },
  { label: 'Equipo', icon: 'briefcase-outline', href: '/equipo' },
  { label: 'Configuración', icon: 'settings-outline', href: '/configuracion' },
];

export function NativeAppNavigation() {
  const { themeStyle, themeColor, dark } = useNativeTheme();
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { canManageAgenda } = useClinicStore();
  const [panel, setPanel] = useState<'create' | null>(null);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const navigate = (href: Href) => { setPanel(null); router.navigate(href); };
  const select = (tab: MobileTab) => {
    navigate(tab === 'home' ? '/dashboard' : tab === 'calendar' ? '/agenda' : tab === 'chat' ? '/bot' : '/cuenta');
  };
  const active: MobileTab | null = panel === 'create' ? null : pathname === '/dashboard' ? 'home' : pathname === '/agenda' ? 'calendar' : pathname === '/bot' ? 'chat' : pathname === '/cuenta' ? 'account' : null;
  return <View style={themeStyle([s.screen, { paddingTop: insets.top }])}>
    <StatusBar style={dark ? "light" : "dark"} />
    <View style={themeStyle(s.content)}><Stack screenOptions={{ headerShown: false, contentStyle: themeStyle({ backgroundColor: '#F8F9FC' }) }} /></View>
    {!keyboardOpen && <MobileBottomBar active={active} onSelect={select} onCreate={() => setPanel('create')} creating={panel === 'create'} />}
    <Modal visible={panel !== null} transparent animationType="slide" onRequestClose={() => setPanel(null)}>
      <View style={themeStyle(s.overlay)}>
        <Pressable accessibilityRole="button" accessibilityLabel="Cerrar panel" onPress={() => setPanel(null)} style={themeStyle(StyleSheet.absoluteFill)} />
        <View accessibilityViewIsModal style={themeStyle([s.sheet, { paddingBottom: Math.max(insets.bottom, 20) }])}>
          <View style={themeStyle(s.handle)} />
          <View style={themeStyle(s.sheetHeader)}><Text accessibilityRole="header" style={themeStyle(s.title)}>Tu espacio de trabajo</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar panel" onPress={() => setPanel(null)} style={themeStyle(s.close)}><Ionicons name="close" size={21} color={themeColor("#52525B")} /></Pressable></View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={themeStyle(s.shortcuts)}>
            {canManageAgenda && <Pressable accessibilityRole="button" onPress={() => navigate({ pathname: '/agenda', params: { crear: '1' } })} style={themeStyle(({ pressed }) => [s.newAppointment, pressed && s.pressed])}><View style={themeStyle(s.primaryIcon)}><Ionicons name="add" size={23} color={themeColor("#FFFFFF")} /></View><Text style={themeStyle(s.primaryLabel)}>Nueva cita</Text><Ionicons name="arrow-forward" size={19} color={themeColor("#FFFFFF")} /></Pressable>}
            {shortcuts.map(item => <Pressable key={item.label} accessibilityRole="button" onPress={() => navigate(item.href)} style={themeStyle(({ pressed }) => [s.shortcut, pressed && s.pressed])}><View style={themeStyle(s.shortcutIcon)}><Ionicons name={item.icon} size={21} color={themeColor("#6D5DFB")} /></View><Text style={themeStyle(s.shortcutLabel)}>{item.label}</Text><Ionicons name="chevron-forward" size={17} color={themeColor("#92929F")} /></Pressable>)}
          </ScrollView>
        </View>
      </View>
    </Modal>
  </View>;
}
const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F9FC' }, content: { flex: 1, minHeight: 0 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,18,26,0.3)' }, sheet: { maxHeight: '85%', paddingHorizontal: 24, paddingTop: 10, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: '#FFFFFF', gap: 12 }, handle: { alignSelf: 'center', width: 32, height: 4, borderRadius: 2, backgroundColor: '#E1DDEB' },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { flex: 1, fontSize: 19, fontWeight: '600', color: '#18181B', letterSpacing: -0.4 }, close: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 22, backgroundColor: '#F6F5FA' },
  shortcuts: { gap: 8, paddingBottom: 8 }, shortcut: { flexDirection: 'row', alignItems: 'center', minHeight: 60, paddingHorizontal: 14, borderRadius: 18, backgroundColor: '#F8F7FC', gap: 12 }, shortcutIcon: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' }, shortcutLabel: { flex: 1, fontSize: 14, color: '#303039', fontWeight: '500' },
  newAppointment: { flexDirection: 'row', alignItems: 'center', minHeight: 66, paddingHorizontal: 14, borderRadius: 18, gap: 12, backgroundColor: '#6D5DFB', marginBottom: 4 }, primaryIcon: { width: 34, height: 34, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)' }, primaryLabel: { flex: 1, color: '#FFFFFF', fontSize: 14, fontWeight: '600' }, pressed: { opacity: 0.65 },
});
