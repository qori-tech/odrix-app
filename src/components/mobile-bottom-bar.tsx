import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type MobileTab = 'home' | 'calendar' | 'chat' | 'account';
const tabs = [
  { id: 'home', label: 'Inicio', icon: 'home', inactive: 'home-outline' },
  { id: 'calendar', label: 'Calendario', icon: 'calendar', inactive: 'calendar-outline' },
  { id: 'chat', label: 'Chat', icon: 'chatbubble-ellipses', inactive: 'chatbubble-ellipses-outline' },
  { id: 'account', label: 'Cuenta', icon: 'person', inactive: 'person-outline' },
] as const;

/** Mobile-only footer: occupies layout space so it never covers screen content. */
export function MobileBottomBar({ active, onSelect, onCreate, creating = false }: {
  active: MobileTab | null; onSelect: (tab: MobileTab) => void; onCreate: () => void; creating?: boolean;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const insets = useSafeAreaInsets();
  const tab = (item: typeof tabs[number]) => <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{ selected: active === item.id }} onPress={() => onSelect(item.id)} style={themeStyle(({ pressed }) => [s.tab, pressed && s.pressed])}>
    <View style={themeStyle(s.icon)}><Ionicons name={active === item.id ? item.icon : item.inactive} size={23} color={themeColor(active === item.id ? '#6D5DFB' : '#92929F')} /></View>
    <Text numberOfLines={1} style={themeStyle([s.label, active === item.id && s.labelActive])}>{item.label}</Text>
  </Pressable>;
  return <View style={themeStyle([s.safeArea, { paddingBottom: Math.max(insets.bottom, 10) }])}>
    <View accessibilityRole="tablist" accessibilityLabel="Navegación principal" style={themeStyle(s.bar)}>
      {tabs.slice(0, 2).map(tab)}
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir acciones y secciones" accessibilityState={{ expanded: creating }} onPress={onCreate} style={themeStyle(({ pressed }) => [s.create, pressed && s.createPressed])}>
        <Ionicons name={creating ? 'close' : 'add'} size={30} color={themeColor("#FFFFFF")} />
      </Pressable>
      {tabs.slice(2).map(tab)}
    </View>
  </View>;
}
const s = StyleSheet.create({
  safeArea: { backgroundColor: '#F8F9FC', paddingHorizontal: 10, paddingTop: 6 },
  bar: { minHeight: 76, paddingHorizontal: 8, paddingVertical: 8, borderRadius: 28, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 2, borderWidth: 1, borderColor: '#EEECFF' },
  tab: { flex: 1, minHeight: 54, alignItems: 'center', justifyContent: 'center', gap: 5 }, icon: { width: 32, height: 26, alignItems: 'center', justifyContent: 'center' },
  label: { color: '#71717A', fontSize: 10, lineHeight: 14, fontWeight: '500' }, labelActive: { color: '#6D5DFB', fontWeight: '700' }, pressed: { opacity: 0.55 },
  create: { width: 76, height: 50, marginHorizontal: 4, borderRadius: 27, backgroundColor: '#6D5DFB', borderWidth: 1, borderColor: '#6D5DFB', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, createPressed: { backgroundColor: '#5C4BF0', transform: [{ scale: 0.96 }] },
});
