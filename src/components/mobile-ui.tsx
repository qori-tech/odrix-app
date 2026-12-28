import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

export const mobilePalette = { canvas: '#F8F9FC', surface: '#FFFFFF', primary: '#6D5DFB', pressed: '#5C4BF0', pale: '#EEECFF', ink: '#18181B', muted: '#71717A', border: '#ECECF1', tintedSurface: '#F4F1FF', tintedBorder: '#E4DFFF', primarySoft: '#8B7DFB' };
export function MobileButton({ label, icon, onPress, disabled = false, secondary = false }: { label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={themeStyle(({ pressed }) => [s.button, secondary && s.secondary, disabled && s.disabled, pressed && s.pressed])}>{icon && <Ionicons name={icon} size={17} color={themeColor(secondary ? mobilePalette.primary : '#FFFFFF')} />}<Text style={themeStyle([s.buttonText, secondary && s.secondaryText])}>{label}</Text></Pressable>;
}
export function MobileSearch({ value, onChange, placeholder }: { value: string; onChange: (value: string) => void; placeholder: string }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <View style={themeStyle(s.search)}><Ionicons name="search-outline" size={18} color={themeColor(mobilePalette.muted)} /><TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={themeColor("#92929F")} autoCorrect={false} value={value} onChangeText={onChange} style={themeStyle(s.input)} />{!!value && <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" onPress={() => onChange('')} style={themeStyle(s.clear)}><Ionicons name="close-circle" size={17} color={themeColor("#A1A1AA")} /></Pressable>}</View>;
}
export function MobileChips<K extends string>({ items, selected, onSelect }: { items: readonly { key: K; label: string; count?: number }[]; selected: K; onSelect: (key: K) => void }) {
  const { themeStyle } = useNativeTheme();
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} style={themeStyle({ flexGrow: 0 })} contentContainerStyle={themeStyle(s.chips)}>{items.map(item => <Pressable accessibilityRole="button" accessibilityState={{ selected: selected === item.key }} key={item.key} onPress={() => onSelect(item.key)} style={themeStyle([s.chip, selected === item.key && s.chipActive])}><Text style={themeStyle([s.chipText, selected === item.key && s.chipTextActive])}>{item.label}</Text>{item.count !== undefined && <Text style={themeStyle(s.chipCount)}>{item.count}</Text>}</Pressable>)}</ScrollView>;
}
export function MobileEmpty({ title, description, icon = 'albums-outline', action }: { title: string; description: string; icon?: keyof typeof Ionicons.glyphMap; action?: ReactNode }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <View style={themeStyle(s.empty)}><View style={themeStyle(s.emptyIcon)}><Ionicons name={icon} size={26} color={themeColor(mobilePalette.primary)} /></View><Text style={themeStyle(s.emptyTitle)}>{title}</Text><Text style={themeStyle(s.emptyDescription)}>{description}</Text>{action}</View>;
}
const s = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: mobilePalette.primary }, buttonText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' }, secondary: { backgroundColor: mobilePalette.pale }, secondaryText: { color: mobilePalette.primary }, disabled: { opacity: 0.45 }, pressed: { opacity: 0.65 },
  search: { minHeight: 48, borderWidth: 1, borderColor: mobilePalette.border, borderRadius: 15, flexDirection: 'row', gap: 10, paddingLeft: 14, paddingRight: 4, alignItems: 'center', backgroundColor: '#FFFFFF' }, input: { flex: 1, minWidth: 0, minHeight: 46, paddingVertical: 10, fontSize: 12, color: mobilePalette.ink }, clear: { width: 40, height: 44, alignItems: 'center', justifyContent: 'center' },
  chips: { gap: 7 }, chip: { minHeight: 44, paddingHorizontal: 13, flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: mobilePalette.border }, chipActive: { backgroundColor: mobilePalette.pale, borderColor: '#E1DAFF' }, chipText: { color: mobilePalette.muted, fontSize: 11 }, chipTextActive: { color: mobilePalette.primary, fontWeight: '600' }, chipCount: { fontSize: 10, color: mobilePalette.primary, backgroundColor: '#F5F3FF', borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 },
  empty: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: mobilePalette.border, borderRadius: 17, padding: 24, minHeight: 180, gap: 12, alignItems: 'center', justifyContent: 'center' }, emptyIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: mobilePalette.pale, alignItems: 'center', justifyContent: 'center' }, emptyTitle: { fontSize: 15, fontWeight: '600', color: mobilePalette.ink, textAlign: 'center' }, emptyDescription: { fontSize: 12, lineHeight: 18, color: mobilePalette.muted, textAlign: 'center' },
});
