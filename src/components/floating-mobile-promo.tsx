import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

export function FloatingMobilePromo() {
  const [expanded, setExpanded] = useState(false);
  const [details, setDetails] = useState(false);
  return <>
    <View pointerEvents="box-none" style={s.position}>
      {expanded ? <View style={s.card}>
        <Pressable accessibilityRole="button" accessibilityLabel="Minimizar aviso de la app móvil" onPress={() => setExpanded(false)} style={({ hovered }) => [s.dismiss, hovered && { backgroundColor: 'rgba(255,255,255,0.18)' }]}><Ionicons name="close" size={16} color={appColor('#FFFFFF', 'text')} /></Pressable>
        <View style={s.heading}><View style={s.phone}><Ionicons name="phone-portrait-outline" size={20} color={appColor('#FFFFFF', 'text')} /></View><Text style={s.title}>Descarga la app móvil</Text></View>
        <View style={s.bottom}><Text style={s.subtitle}>Tu agenda, donde estés.</Text><Pressable accessibilityRole="button" accessibilityLabel="Ver disponibilidad de la app móvil" onPress={() => setDetails(true)} style={({ hovered, pressed }) => [s.arrow, (hovered || pressed) && { backgroundColor: appColor('#EEECFF', 'surface') }]}><Ionicons name="arrow-forward" color={appColor('#6D5DFB', 'text')} size={18} /></Pressable></View>
      </View> : <Pressable accessibilityRole="button" accessibilityLabel="Mostrar aviso de la app móvil" onPress={() => setExpanded(true)} style={({ hovered }) => [s.launcher, hovered && { backgroundColor: appColor('#5C4BF0', 'surface') }]}><Ionicons name="phone-portrait-outline" size={18} color={appColor('#FFFFFF', 'text')} /><Text style={s.launcherText}>App móvil</Text></Pressable>}
    </View>
    <Modal visible={details} transparent animationType="fade" onRequestClose={() => setDetails(false)}><View style={s.overlay}><View accessibilityViewIsModal style={s.dialog}><View style={s.dialogHeader}><Text style={s.dialogTitle}>App móvil</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar información de la app móvil" onPress={() => setDetails(false)} style={s.dialogClose}><Ionicons name="close" size={20} color={appColor('#71717A', 'text')} /></Pressable></View><Text style={s.dialogText}>El enlace de descarga estará disponible próximamente.</Text></View></View></Modal>
  </>;
}
const s = StyleSheet.create({
  position: { position: 'fixed', bottom: 24, right: 24, zIndex: 30, maxWidth: 'calc(100vw - 32px)' } as any,
  card: { width: 280, maxWidth: '100%', borderRadius: 18, backgroundColor: appColor('#6D5DFB', 'surface'), padding: 18, gap: 12, boxShadow: '0 8px 28px rgba(65,48,157,0.2)' },
  dismiss: { position: 'absolute', right: 5, top: 5, width: 28, height: 28, justifyContent: 'center', alignItems: 'center', borderRadius: 8, zIndex: 1 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingRight: 14 }, phone: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.14)', borderRadius: 9 }, title: { flex: 1, fontFamily: 'Inter', fontSize: 13, fontWeight: '600', color: appColor('#FFFFFF', 'text'), lineHeight: 18 },
  bottom: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 1 }, subtitle: { flex: 1, fontFamily: 'Inter', fontSize: 11, color: appColor('#E4DFFF', 'text'), lineHeight: 18 }, arrow: { width: 32, height: 32, borderRadius: 16, backgroundColor: appColor('#FFFFFF', 'surface'), alignItems: 'center', justifyContent: 'center' },
  launcher: { alignSelf: 'flex-end', flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, paddingHorizontal: 14, borderRadius: 14, backgroundColor: appColor('#6D5DFB', 'surface'), boxShadow: '0 4px 16px rgba(65,48,157,0.16)' }, launcherText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#FFFFFF', 'text') },
  overlay: { flex: 1, padding: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(24,24,39,0.35)' }, dialog: { width: '100%', maxWidth: 380, padding: 24, borderRadius: 18, backgroundColor: appColor('#FFFFFF', 'surface'), gap: 16 }, dialogHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, dialogTitle: { fontFamily: 'Inter', fontSize: 20, fontWeight: '600', color: appColor('#18181B', 'text') }, dialogText: { fontFamily: 'Inter', fontSize: 13, lineHeight: 21, color: appColor('#71717A', 'text') }, dialogClose: { width: 34, height: 34, borderRadius: 9, backgroundColor: appColor('#F8F9FC', 'surface'), justifyContent: 'center', alignItems: 'center' },
});
