import { useNativeTheme } from '@/components/native-theme';
import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';
import type { ProfilePhotoProps } from './profile-photo-field';
export function ProfilePhotoField({ photo, initials }: ProfilePhotoProps) {
  const { themeStyle } = useNativeTheme();
  return <View style={themeStyle(s.row)}><View style={themeStyle(s.avatar)}>{photo ? <Image source={{ uri: photo }} contentFit="cover" accessibilityLabel="Tu foto de perfil" style={themeStyle(StyleSheet.absoluteFill)} /> : <Text style={themeStyle(s.initials)}>{initials}</Text>}</View><View style={themeStyle(s.copy)}><Text style={themeStyle(s.title)}>Tu foto de perfil</Text><Text style={themeStyle(s.hint)}>Puedes cambiarla desde la versión web.</Text></View></View>;
}
const s = StyleSheet.create({ row: { flexDirection: 'row', gap: 14, alignItems: 'center', paddingVertical: 4 }, avatar: { width: 60, height: 60, borderRadius: 20, overflow: 'hidden', backgroundColor: '#EEECFF', alignItems: 'center', justifyContent: 'center' }, initials: { color: '#6D5DFB', fontSize: 20, fontWeight: '600' }, copy: { flex: 1, minWidth: 0, gap: 6 }, title: { fontSize: 13, color: '#18181B', fontWeight: '600' }, hint: { fontSize: 10, lineHeight: 16, color: '#71717A' } });
