import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';

export function ClinicalRefreshButton({ label = 'Actualizar', accessibilityLabel, loading = false, disabled = false, onPress }: { label?: string; accessibilityLabel: string; loading?: boolean; disabled?: boolean; onPress: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: disabled || loading, busy: loading }} disabled={disabled || loading} onPress={onPress} style={themeStyle(({ hovered, pressed }) => [s.refresh, (hovered || pressed) && s.hover, (disabled || loading) && s.disabled])}>
    <Ionicons name="refresh-outline" size={16} color={themeColor(appColor('#52525B', 'text'))} />
    <Text style={themeStyle(s.buttonText)}>{loading ? 'Actualizando…' : label}</Text>
  </Pressable>;
}

export function ClinicalEmptyState({ icon, title, description, compact = false }: { icon: keyof typeof Ionicons.glyphMap; title: string; description: string; compact?: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  if (compact) return <View style={themeStyle(s.emptyCompact)}><View style={themeStyle(s.icon)}><Ionicons name={icon} size={22} color={themeColor(appColor('#6D5DFB', 'text'))} /></View><View style={themeStyle(s.emptyCopy)}><Text style={themeStyle([s.title, s.alignLeft])}>{title}</Text><Text style={themeStyle([s.description, s.alignLeft])}>{description}</Text></View></View>;
  return <View style={themeStyle(s.empty)}>
    <View style={themeStyle(s.icon)}><Ionicons name={icon} size={22} color={themeColor(appColor('#6D5DFB', 'text'))} /></View>
    <Text style={themeStyle(s.title)}>{title}</Text>
    <Text style={themeStyle(s.description)}>{description}</Text>
  </View>;
}

const s = StyleSheet.create({
  emptyCompact: { padding: 16, gap: 12, flexDirection: 'row', alignItems: 'center', borderRadius: 10, backgroundColor: appColor('#F8F9FC', 'surface') }, emptyCopy: { flex: 1, minWidth: 0, gap: 3 }, alignLeft: { textAlign: 'left' },
  refresh: { alignSelf: 'flex-start', minHeight: 40, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 9, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FFFFFF', 'surface'), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  hover: { backgroundColor: appColor('#F4F4F7', 'surface') }, disabled: { opacity: .5 },
  buttonText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#52525B', 'text') },
  empty: { padding: 24, gap: 8, alignItems: 'center', borderRadius: 12, borderWidth: 1, borderStyle: 'dashed', borderColor: appColor('#DED9F8', 'border'), backgroundColor: appColor('#F8F9FC', 'surface') },
  icon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#EEECFF', 'surface'), marginBottom: 4 },
  title: { fontFamily: 'Inter', fontSize: 14, lineHeight: 21, fontWeight: '600', color: appColor('#18181B', 'text'), textAlign: 'center' },
  description: { fontFamily: 'Inter', fontSize: 12, lineHeight: 19, color: appColor('#71717A', 'text'), textAlign: 'center', maxWidth: 420 },
});
