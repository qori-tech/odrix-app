import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import { useClinicStore } from './clinic-store';
import { inboxAppointmentLabel, inboxSummaryLabel, inboxDestination, inboxTitle, visibleUnreadIds, type InboxItem } from '@/lib/clinic-inbox-model';

export function ClinicInboxPanel({ onClose }: { onClose: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { inbox, inboxReady, inboxLoading, inboxError, reloadInbox, markInboxRead } = useClinicStore();
  const [error, setError] = useState(''); const pending = useRef(false);
  const ids = visibleUnreadIds(inbox.items);
  const mark = async (chosen: readonly string[]) => {
    if (pending.current || inboxLoading) return;
    pending.current = true; setError('');
    try { await markInboxRead(chosen); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'No se pudo guardar la lectura.'); }
    finally { pending.current = false; }
  };
  const open = (row: InboxItem) => { onClose(); router.push(inboxDestination(row)); };
  return <View style={themeStyle([s.body, { flexShrink: 1 }])}>
    <View style={themeStyle(s.toolbar)}><Text style={themeStyle(s.muted)}>{inboxReady ? `${inbox.unread} sin leer` : 'Bandeja de tu cuenta'}</Text><Pressable accessibilityRole="button" disabled={inboxLoading} onPress={() => { setError(''); void reloadInbox(); }} style={themeStyle(s.smallButton)}><Text style={themeStyle(s.link)}>{inboxLoading ? 'Actualizando…' : 'Actualizar avisos'}</Text></Pressable></View>
    {!!(inboxError || error) && <Text accessibilityRole="alert" style={themeStyle(s.error)}>{inboxError || error}</Text>}
    {inboxReady && ids.length > 0 && <Pressable accessibilityRole="button" disabled={inboxLoading} onPress={() => void mark(ids)} style={themeStyle(s.smallButton)}><Text style={themeStyle(s.link)}>Marcar visibles como leídos</Text></Pressable>}
    {inboxReady && !inbox.items.length && <Text style={themeStyle(s.muted)}>No tienes avisos. Aparecerán aquí los nuevos eventos que tengas habilitados.</Text>}
    <ScrollView style={themeStyle([s.list, { flexShrink: 1, minHeight: 0 }])} contentContainerStyle={themeStyle({ gap: 10 })}>
      {inbox.items.map(row => <View key={row.id} style={themeStyle([s.item, !row.read_at && s.unread])}>
        <Pressable accessibilityRole="button" accessibilityLabel={`Abrir ${inboxTitle(row.kind).toLowerCase()} de ${row.name}`} disabled={inboxLoading} onPress={() => open(row)} style={themeStyle(s.open)}>
          <View style={themeStyle(s.icon)}><Ionicons name={row.kind === 'daily_summary' ? 'list-outline' : row.kind === 'appointment_reminder' ? 'time-outline' : row.kind === 'patient_created' ? 'person-add-outline' : row.kind === 'appointment_cancelled' ? 'close-circle-outline' : 'calendar-outline'} size={18} color={themeColor(appColor('#6D5DFB', 'text'))} /></View>
          <View style={themeStyle(s.details)}><Text style={themeStyle(s.title)}>{inboxTitle(row.kind)}</Text><Text numberOfLines={1} style={themeStyle(s.name)}>{row.name}</Text>{row.kind === 'appointment_reminder' && <Text style={themeStyle(s.name)}>Cita: {inboxAppointmentLabel(row)}</Text>}{row.kind === 'daily_summary' && <Text style={themeStyle(s.name)}>{inboxSummaryLabel(row)}</Text>}<Text style={themeStyle(s.muted)}>{new Date(row.created_at).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</Text></View>
        </Pressable>
        {!row.read_at ? <Pressable accessibilityRole="button" accessibilityLabel={`Marcar aviso de ${row.name} como leído`} disabled={inboxLoading} onPress={() => void mark([row.id])} style={themeStyle(s.smallButton)}><Text style={themeStyle(s.link)}>Marcar leído</Text></Pressable> : <Text style={themeStyle(s.muted)}>Leído</Text>}
      </View>)}
    </ScrollView>
    {inboxReady && <Text style={themeStyle(s.muted)}>Hasta 50 avisos · No leídos primero. Se actualizan al abrir y cada minuto.</Text>}
  </View>;
}
const s = StyleSheet.create({ body: { gap: 10, minHeight: 100, minWidth: 0 }, toolbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, list: { maxHeight: 380, flexGrow: 0 }, item: { gap: 8, padding: 14, borderRadius: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#F8F9FC', 'surface') }, unread: { borderColor: appColor('#D9D4FF', 'border'), backgroundColor: appColor('#F2EFFF', 'surface') }, open: { flexDirection: 'row', gap: 12, alignItems: 'center' }, details: { flex: 1, gap: 5, minWidth: 0 }, icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center' }, title: { fontFamily: 'Inter', fontSize: 13, fontWeight: '600', color: appColor('#18181B', 'text') }, name: { fontFamily: 'Inter', fontSize: 12, color: appColor('#52525B', 'text') }, muted: { fontFamily: 'Inter', fontSize: 11, lineHeight: 17, color: appColor('#71717A', 'text') }, link: { fontFamily: 'Inter', fontSize: 12, color: appColor('#6D5DFB', 'text') }, smallButton: { minHeight: 36, justifyContent: 'center' }, error: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#BE123C', 'text') } });
