import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image as ExpoImage } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ProfilePhotoProps } from './profile-photo-field';
import { useImageUpload } from '@/hooks/use-image-upload.web';

export function ProfilePhotoField({ photo, initials, onChange, onBusyChange, disabled = false }: ProfilePhotoProps) {
  const { input, busy: reading, error, selectFile, clearError } = useImageUpload({ onChange, onBusyChange });
  const busy=reading||disabled;
  return <View style={s.field}>
    <View style={s.row}><View style={s.avatar}>{photo ? <ExpoImage source={{ uri: photo }} accessibilityLabel="Foto de perfil" contentFit="cover" style={s.photo} /> : <Text style={s.initials}>{initials}</Text>}</View><View style={{ flex: 1, gap: 9 }}>
      <Text style={s.label}>Foto de perfil</Text><View style={s.actions}><Pressable accessibilityRole="button" accessibilityLabel="Cambiar foto de perfil" accessibilityState={{ busy, disabled: busy }} disabled={busy} onPress={() => input.current?.click()} style={({ hovered }) => [s.button, hovered && s.hover, busy && s.disabled]}><Ionicons name="cloud-upload-outline" size={15} color={appColor('#52525B', 'text')} /><Text style={s.buttonText}>{busy ? 'Cargando…' : 'Cambiar foto'}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Quitar foto de perfil" accessibilityState={{ disabled: !photo || busy }} disabled={!photo || busy} onPress={() => { onChange(undefined); clearError(); }} style={({ hovered }) => [s.button, hovered && s.hover, (!photo || busy) && s.disabled]}><Text style={s.buttonText}>Quitar</Text></Pressable></View><Text style={s.hint}>PNG, JPG o WEBP · Máximo 5 MB</Text>
    </View></View>
    <input ref={input} aria-label="Archivo de foto de perfil" type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={event => { selectFile(event.target.files?.[0]); event.target.value = ''; }} />
    {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.error}>{error}</Text>}
  </View>;
}
const s = StyleSheet.create({
  field: { gap: 10 }, row: { flexDirection: 'row', alignItems: 'center', gap: 18 }, avatar: { width: 76, height: 76, borderRadius: 24, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, photo: { width: 76, height: 76 }, initials: { fontFamily: 'Inter', fontSize: 24, fontWeight: '600', color: appColor('#6D5DFB', 'text') }, label: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#18181B', 'text') }, actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, button: { minHeight: 36, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 9 }, buttonText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#52525B', 'text') }, hover: { backgroundColor: appColor('#F8F7FC', 'surface') }, disabled: { opacity: 0.45 }, hint: { fontFamily: 'Inter', fontSize: 10, lineHeight: 16, color: appColor('#92929F', 'text') }, error: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#BE123C', 'text') },
});
