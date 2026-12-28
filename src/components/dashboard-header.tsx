import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { exportDashboard, type DashboardExportRow } from './dashboard-export';
import { useClinicStore } from './clinic-store';
import { MemberAvatar } from './member-avatar';
import { AccountMenu } from './account-menu';
import { ClinicInboxPanel } from './clinic-inbox-panel';

type Alert = { label: string; count: number; href: '/agenda' | '/tratamientos' | '/pacientes' };
export function DashboardHeader({ today, stats, alerts }: { today: string; stats?: readonly DashboardExportRow[]; alerts: readonly Alert[] }) {
  const { profile } = useClinicStore();
  return <PageHeader title="Dashboard" subtitle={<>Hola, {profile.name.split(' ')[0]} {!!today&&<Text style={s.date}>· {today}</Text>}</>} stats={stats} alerts={alerts} />;
}

export function PageHeader({ title, subtitle, stats, action, showAgendaShortcut = true }: { title: string; subtitle?: ReactNode; stats?: readonly DashboardExportRow[]; alerts?: readonly Alert[]; action?: ReactNode; showAgendaShortcut?: boolean }) {
  const {members,dashboardData,dashboardLoading,dashboardError,inbox,inboxReady,reloadInbox}=useClinicStore();
  const { width } = useWindowDimensions();
  const [panel, setPanel] = useState<'help' | 'notifications' | null>(null);
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState('');
  return <>
    <View style={s.header}>
      <View style={s.heading}><Text role="heading" style={s.title}>{title}</Text>{!!subtitle && <Text style={s.subtitle}>{subtitle}</Text>}</View>
      <View style={s.actions}>
        <Link href="/equipo" asChild><Pressable accessibilityLabel="Ver equipo de la clínica"><View style={[s.team, width < 900 && { display: 'none' }]}>{members.slice(0,3).map((member, index) => <View key={member.id} style={[s.member, { backgroundColor: appColor('#E7DFFF','surface'), marginLeft: index === 0 ? 0 : -9, zIndex: 3 - index }]}><MemberAvatar memberId={member.id} name={member.name} initials={member.initials} size={26} /></View>)}<View style={s.teamPlus}><Ionicons name="people-outline" color={appColor('#71717A', 'text')} size={16} /></View></View></Pressable></Link>
        {width >= 900 && <View style={s.separator} />}
        {width >= 600 && width < 768 && <IconButton label={`Información de ${title}`} icon="information-circle-outline" onPress={() => setPanel('help')} />}
        <IconButton label={inboxReady ? `Ver notificaciones: ${inbox.unread} sin leer` : 'Ver notificaciones'} icon="notifications-outline" onPress={() => {void reloadInbox();setPanel('notifications');}} count={inboxReady ? inbox.unread : 0} />
        {showAgendaShortcut && <Link href={{ pathname: '/agenda', params: { crear: '1' } }} asChild><Pressable accessibilityLabel="Crear nueva cita"><View style={s.agendaShortcut}><Ionicons name="calendar-outline" color={appColor('#6D5DFB', 'text')} size={17} /><Text style={s.agendaShortcutText}>Nueva cita</Text></View></Pressable></Link>}
        {action}
        {stats && <Pressable accessibilityRole="button" accessibilityLabel="Exportar resumen del dashboard" accessibilityState={{ busy: exporting, disabled: exporting||dashboardLoading||!!dashboardError||!dashboardData }} disabled={exporting||dashboardLoading||!!dashboardError||!dashboardData} onPress={async () => {
          if(dashboardLoading||dashboardError||!dashboardData)return;setExporting(true); setNotice('');
          try { await exportDashboard([...stats]); }
          catch { setNotice('No se pudo exportar el resumen. Inténtalo de nuevo.'); }
          finally { setExporting(false); }
        }} style={({ hovered, pressed }) => [s.exportButton, (hovered || pressed) && { backgroundColor: appColor('#5C4BF0', 'surface') }]}><Text style={s.exportText}>{exporting ? 'Exportando…' : 'Exportar'}</Text><Ionicons name="download-outline" size={16} color={appColor('#FFFFFF', 'text')} /></Pressable>}
        {width < 768 && <AccountMenu />}
      </View>
    </View>
    {!!notice && <Text accessibilityLiveRegion="polite" style={s.subtitle}>{notice}</Text>}
    <Modal visible={panel !== null} transparent animationType="fade" onRequestClose={() => setPanel(null)}>
      <View style={s.overlay}><Pressable accessibilityRole="button" accessibilityLabel="Cerrar panel" onPress={() => setPanel(null)} style={StyleSheet.absoluteFill} /><View style={[s.panel, { maxHeight: '90%' }]}>
        <View style={s.panelHeader}><Text style={s.panelTitle}>{panel === 'help' ? title : 'Notificaciones'}</Text><IconButton label="Cerrar notificaciones e información" icon="close" onPress={() => setPanel(null)} /></View>
        {panel === 'help' ? <Text style={s.panelText}>{stats ? 'Consulta indicadores y exporta el resumen en CSV. ' : ''}Los indicadores usan los registros de tu clínica y respetan tus permisos.</Text> : <ClinicInboxPanel onClose={() => setPanel(null)} />}
      </View></View>
    </Modal>
  </>;
}
function IconButton({ label, icon, onPress, count = 0 }: { label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void; count?: number }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ hovered, pressed }) => [s.iconButton, (hovered || pressed) && { backgroundColor: appColor('#EEECFF', 'surface') }]}><Ionicons name={icon} color={appColor('#71717A', 'text')} size={19} />{count > 0 && <View style={s.badge}><Text style={s.badgeText}>{count > 99 ? '99+' : count}</Text></View>}</Pressable>;
}
const s = StyleSheet.create({
  badge: { position: 'absolute', top: 0, right: 0, minWidth: 16, height: 16, paddingHorizontal: 3, borderRadius: 8, backgroundColor: appColor('#6D5DFB', 'surface'), alignItems: 'center', justifyContent: 'center' }, badgeText: { color: appColor('#FFFFFF', 'text'), fontSize: 9, fontWeight: '600' },
  agendaShortcut: { minHeight: 38, paddingHorizontal: 14, borderRadius: 8, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FFFFFF', 'surface'), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  agendaShortcutText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#6D5DFB', 'text') },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 18, paddingBottom: 20, borderBottomWidth: 1, borderColor: appColor('#E4E4E7', 'border') }, heading: { gap: 6, flexGrow: 1 }, title: { fontFamily: 'Inter', fontSize: 22, fontWeight: '600', letterSpacing: -0.6, color: appColor('#18181B', 'text') }, subtitle: { fontFamily: 'Inter', fontSize: 12, lineHeight: 19, color: appColor('#71717A', 'text') }, date: { color: appColor('#8B8B95', 'text') }, actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, maxWidth: '100%', flexShrink: 1 }, team: { flexDirection: 'row', alignItems: 'center', minHeight: 40 }, member: { height: 30, width: 30, borderRadius: 15, borderWidth: 2, borderColor: appColor('#F8F9FC', 'border'), alignItems: 'center', justifyContent: 'center' }, memberText: { fontFamily: 'Inter', fontSize: 9, color: appColor('#52525B', 'text'), fontWeight: '600' }, teamPlus: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#F0EFF5', 'surface'), marginLeft: 6 }, separator: { width: 1, height: 24, backgroundColor: appColor('#E4E4E7', 'surface'), marginHorizontal: 8 }, iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center', borderRadius: 9 }, dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: appColor('#6D5DFB', 'surface'), position: 'absolute', right: 9, top: 7, borderWidth: 1, borderColor: appColor('#F8F9FC', 'border') }, agendaButton: { width: 38, height: 38, backgroundColor: appColor('#EEECFF', 'surface'), borderRadius: 9, alignItems: 'center', justifyContent: 'center' }, exportButton: { minHeight: 38, paddingHorizontal: 15, borderRadius: 8, backgroundColor: appColor('#6D5DFB', 'surface'), flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 }, exportText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#FFFFFF', 'text') }, account: { width: 34, height: 34, borderRadius: 17, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center', marginLeft: 4 }, accountText: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', color: appColor('#6D5DFB', 'text') }, overlay: { flex: 1, backgroundColor: 'rgba(24,24,27,0.3)', alignItems: 'center', justifyContent: 'center', padding: 24 }, panel: { width: '100%', maxWidth: 420, padding: 24, borderRadius: 18, backgroundColor: appColor('#FFFFFF', 'surface'), gap: 14 }, panelHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, panelTitle: { fontFamily: 'Inter', fontSize: 17, fontWeight: '600', color: appColor('#18181B', 'text') }, panelText: { fontFamily: 'Inter', fontSize: 13, lineHeight: 22, color: appColor('#71717A', 'text') }, notification: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 10 }, notificationCount: { width: 30, height: 30, alignItems: 'center', justifyContent: 'center', borderRadius: 8, backgroundColor: appColor('#EEECFF', 'surface') }, notificationText: { flex: 1, fontFamily: 'Inter', fontSize: 13, color: appColor('#18181B', 'text') },
});
