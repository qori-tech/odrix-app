import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useImageUpload } from '@/hooks/use-image-upload.web';
import type { ClinicBrandingProps } from './clinic-branding-field';

export function ClinicBrandingField({ name, logo, cover, onChange, onBusyChange }: ClinicBrandingProps) {
  const loading = useRef({ logo: false, cover: false });
  const track = (field: 'logo' | 'cover', value: boolean) => { loading.current[field] = value; onBusyChange?.(loading.current.logo || loading.current.cover); };
  const { input: logoInput, busy: logoBusy, error: logoError, selectFile: selectLogo, clearError: clearLogoError } = useImageUpload({ onChange: value => onChange({ logo: value }), onBusyChange: value => track('logo', value) });
  const { input: coverInput, busy: coverBusy, error: coverError, selectFile: selectCover, clearError: clearCoverError } = useImageUpload({ onChange: value => onChange({ cover: value }), onBusyChange: value => track('cover', value) });
  const busy = logoBusy || coverBusy;
  return <View style={s.field}>
    <View style={s.cover}>
      {!!cover && <Image source={{ uri: cover }} accessibilityLabel="Portada de la clínica" contentFit="cover" style={StyleSheet.absoluteFill} />}
      <View style={s.coverActions}><Action label={coverBusy ? 'Cargando…' : 'Cambiar portada'} accessibilityLabel="Cambiar portada de la clínica" icon="image-outline" disabled={busy} onPress={() => coverInput.current?.click()} />{!!cover && <Action label="Quitar" accessibilityLabel="Quitar portada de la clínica" icon="trash-outline" disabled={busy} onPress={() => { onChange({ cover: undefined }); clearCoverError(); }} />}</View>
    </View>
    <View style={s.logoRow}><View style={s.logo}>{logo ? <Image source={{ uri: logo }} accessibilityLabel="Logo de la clínica" contentFit="contain" style={s.logoImage} /> : <Text style={s.initial}>{name.trim().charAt(0).toLocaleUpperCase('es') || 'N'}</Text>}</View><View style={s.logoActions}><Action label={logoBusy ? 'Cargando…' : logo ? 'Cambiar logo' : 'Subir logo'} accessibilityLabel="Cambiar logo de la clínica" icon="cloud-upload-outline" disabled={busy} onPress={() => logoInput.current?.click()} /><Action label="Quitar" accessibilityLabel="Quitar logo de la clínica" disabled={busy || !logo} onPress={() => { onChange({ logo: undefined }); clearLogoError(); }} /></View></View>
    <Text style={s.hint}>PNG, JPG o WEBP · Máximo 5 MB por imagen</Text>
    <input ref={logoInput} aria-label="Archivo del logo de la clínica" type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={event => { selectLogo(event.target.files?.[0]); event.target.value = ''; }} />
    <input ref={coverInput} aria-label="Archivo de portada de la clínica" type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={event => { selectCover(event.target.files?.[0]); event.target.value = ''; }} />
    {!!(logoError || coverError) && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={s.error}>{logoError || coverError}</Text>}
  </View>;
}
function Action({ label, accessibilityLabel, icon, disabled, onPress }: { label: string; accessibilityLabel: string; icon?: keyof typeof Ionicons.glyphMap; disabled?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress} style={({ hovered }) => [s.button, hovered && !disabled && { backgroundColor: appColor('#F8F7FC', 'surface'), borderColor: appColor('#CFC9F7', 'border') }, disabled && { opacity: 0.45 }]}>{icon && <Ionicons name={icon} size={14} color={appColor('#52525B', 'text')} />}<Text style={s.buttonText}>{label}</Text></Pressable>;
}
const s = StyleSheet.create({
  field: { gap: 10 }, cover: { minHeight: 132, backgroundColor: appColor('#EEECFF', 'surface'), borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 14, overflow: 'hidden', alignItems: 'flex-end', justifyContent: 'flex-start', padding: 12 }, coverActions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 }, logoRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12, marginTop: -34, paddingLeft: 16 }, logo: { width: 72, height: 72, borderRadius: 24, backgroundColor: appColor('#FFFFFF', 'surface'), borderWidth: 4, borderColor: appColor('#FFFFFF', 'border'), alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, logoImage: { width: 64, height: 64 }, initial: { fontFamily: 'Inter', fontSize: 26, color: appColor('#6D5DFB', 'text'), fontWeight: '600' }, logoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, paddingBottom: 5 }, button: { minHeight: 34, paddingHorizontal: 11, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 9, backgroundColor: appColor('#FFFFFF', 'surface'), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 }, buttonText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#52525B', 'text') }, hint: { fontFamily: 'Inter', fontSize: 10, lineHeight: 16, color: appColor('#92929F', 'text'), paddingLeft: 16 }, error: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#BE123C', 'text') },
});
