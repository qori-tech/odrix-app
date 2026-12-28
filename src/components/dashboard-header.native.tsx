import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountMenu } from './account-menu';
import { ClinicInboxPanel } from './clinic-inbox-panel';
import { useClinicStore } from './clinic-store';
import { exportDashboard, type DashboardExportRow } from './dashboard-export';
import { MobilePageHeader } from './mobile-page-header';

type Alert = { label: string; count: number; href: '/agenda' | '/tratamientos' | '/pacientes' };
export function DashboardHeader({ today, stats }: { today: string; stats?: readonly DashboardExportRow[]; alerts: readonly Alert[] }) {
  const { profile } = useClinicStore();
  return <PageHeader title="Dashboard" subtitle={`Hola, ${profile.name.split(' ')[0]}${today ? ` · ${today}` : ''}`} stats={stats} />;
}
export function PageHeader({ title, subtitle, stats, action }: { title: string; subtitle?: ReactNode; stats?: readonly DashboardExportRow[]; alerts?: readonly Alert[]; action?: ReactNode; showAgendaShortcut?: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const { inbox, inboxReady, reloadInbox } = useClinicStore();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const share = async () => { if (busy || !stats) return;setBusy(true);setNotice('');try { await exportDashboard([...stats]); } catch { setNotice('No se pudo compartir el resumen.'); } finally { setBusy(false); } };
  return <View style={themeStyle(s.container)}>
    <MobilePageHeader title={title} subtitle={subtitle} actions={<>
      {stats && <Pressable accessibilityRole="button" accessibilityLabel="Compartir resumen" disabled={busy} onPress={() => void share()} style={themeStyle(s.icon)}><Ionicons name="share-outline" size={19} color={themeColor("#52525B")} /></Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={inboxReady ? `Ver actividad, ${inbox.unread} avisos sin leer` : 'Ver actividad'} onPress={() => { setOpen(true);void reloadInbox(); }} style={themeStyle(s.icon)}><Ionicons name="notifications-outline" size={20} color={themeColor("#52525B")} />{inboxReady && inbox.unread > 0 && <View style={themeStyle(s.dot)} />}</Pressable>
      <AccountMenu />
    </>} />
    {!!action && <View style={themeStyle(s.action)}>{action}</View>}
    {!!notice && <Text accessibilityRole="alert" style={themeStyle(s.notice)}>{notice}</Text>}
    <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}><View style={themeStyle(s.overlay)}><Pressable accessibilityRole="button" accessibilityLabel="Cerrar actividad" onPress={() => setOpen(false)} style={themeStyle(StyleSheet.absoluteFill)} /><View accessibilityViewIsModal style={themeStyle([s.sheet, { paddingBottom: Math.max(insets.bottom, 20) }])}><View style={themeStyle(s.sheetHeading)}><Text style={themeStyle(s.title)}>Actividad</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar actividad" onPress={() => setOpen(false)} style={themeStyle(s.icon)}><Ionicons name="close" size={22} color={themeColor("#52525B")} /></Pressable></View><ClinicInboxPanel onClose={() => setOpen(false)} /></View></View></Modal>
  </View>;
}
const s = StyleSheet.create({
  container: { gap: 8 }, icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 }, dot: { position: 'absolute', width: 6, height: 6, borderRadius: 3, top: 8, right: 10, backgroundColor: '#6D5DFB' }, action: { alignItems: 'flex-end' }, notice: { fontSize: 12, lineHeight: 18, color: '#71717A' }, overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,18,26,0.3)' }, sheet: { maxHeight: '85%', borderTopLeftRadius: 26, borderTopRightRadius: 26, padding: 20, backgroundColor: '#FFFFFF', gap: 12 }, sheetHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { fontSize: 18, color: '#18181B', fontWeight: '600' },
});
