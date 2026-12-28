import { useNativeTheme } from '@/components/native-theme';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

export function MobilePageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  const { themeStyle } = useNativeTheme();
  return <View style={themeStyle(s.header)}><View style={themeStyle(s.heading)}><Text accessibilityRole="header" numberOfLines={1} style={themeStyle(s.title)}>{title}</Text>{!!subtitle && <Text numberOfLines={2} style={themeStyle(s.subtitle)}>{subtitle}</Text>}</View><View style={themeStyle(s.actions)}>{actions}</View></View>;
}
const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, minHeight: 52 }, heading: { flex: 1, minWidth: 0, gap: 5 }, title: { fontSize: 22, lineHeight: 28, letterSpacing: -0.65, fontWeight: '700', color: '#18181B' }, subtitle: { fontSize: 11, lineHeight: 16, color: '#71717A' }, actions: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 0 },
});
