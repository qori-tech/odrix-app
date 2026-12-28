import { useNativeTheme } from '@/components/native-theme';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import type { ClinicBrandingProps } from './clinic-branding-field';
export function ClinicBrandingField({ name, logo, cover }: ClinicBrandingProps) {
  const { themeStyle } = useNativeTheme();
  return <View style={themeStyle(s.card)}><View style={themeStyle(s.cover)}>{cover && <Image source={{ uri: cover }} contentFit="cover" accessibilityLabel="Portada de la clínica" style={themeStyle(StyleSheet.absoluteFill)} />}<View style={themeStyle(s.mark)}>{logo ? <Image source={{ uri: logo }} contentFit="cover" accessibilityLabel="Logo de la clínica" style={themeStyle(StyleSheet.absoluteFill)} /> : <Text style={themeStyle(s.initial)}>{name.trim().slice(0, 1).toUpperCase() || 'N'}</Text>}</View></View><Text style={themeStyle(s.name)}>{name}</Text><Text style={themeStyle(s.hint)}>Actualiza el logo y la portada desde la versión web.</Text></View>;
}
const s = StyleSheet.create({ card: { gap: 10 }, cover: { height: 106, borderRadius: 15, backgroundColor: '#EEECFF', overflow: 'hidden', justifyContent: 'flex-end', padding: 12 }, mark: { width: 46, height: 46, borderRadius: 15, backgroundColor: '#6D5DFB', overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: '#FFFFFF' }, initial: { fontSize: 20, fontWeight: '600', color: '#FFFFFF' }, name: { fontSize: 14, fontWeight: '600', color: '#18181B' }, hint: { fontSize: 10, lineHeight: 16, color: '#71717A' } });
