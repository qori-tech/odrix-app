import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useClinicStore } from '@/components/clinic-store';
import { MobileDashboard } from '@/components/mobile-dashboard';
import { ClinicInboxPanel } from '@/components/clinic-inbox-panel';
import { dashboardExportRows } from '@/lib/dashboard-model';
import { exportDashboard } from '@/components/dashboard-export';

export default function NativeDashboardScreen() {
  const { themeStyle, themeColor } = useNativeTheme();
  const { dashboardData, dashboardLoading, dashboardError, reloadDashboard, profile, inbox, inboxReady, reloadInbox } = useClinicStore();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [activityOpen, setActivityOpen] = useState(false);
  useFocusEffect(useCallback(() => { void reloadDashboard(); }, [reloadDashboard]));
  return <>
    <MobileDashboard data={dashboardData} loading={dashboardLoading} error={dashboardError} profile={profile} unread={inboxReady ? inbox.unread : 0} onActivity={() => { setActivityOpen(true); void reloadInbox(); }} onRefresh={() => void reloadDashboard()} onNavigate={href => router.navigate(href)} onShare={async () => { if (dashboardData) await exportDashboard(dashboardExportRows(dashboardData)); }} />
    <Modal visible={activityOpen} transparent animationType="slide" onRequestClose={() => setActivityOpen(false)}><View style={themeStyle(s.overlay)}><Pressable accessibilityRole="button" accessibilityLabel="Cerrar notificaciones" onPress={() => setActivityOpen(false)} style={themeStyle(StyleSheet.absoluteFill)} /><View accessibilityViewIsModal style={themeStyle([s.sheet, { paddingBottom: Math.max(insets.bottom, 20) }])}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>Notificaciones</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar notificaciones" onPress={() => setActivityOpen(false)} style={themeStyle(s.close)}><Ionicons name="close" size={22} color={themeColor("#52525B")} /></Pressable></View><ClinicInboxPanel onClose={() => setActivityOpen(false)} /></View></View></Modal>
  </>;
}
const s = StyleSheet.create({ overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(18,18,26,0.3)' }, sheet: { maxHeight: '85%', padding: 20, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: '#FFFFFF', gap: 12 }, heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, title: { fontSize: 18, fontWeight: '600', color: '#18181B' }, close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' } });
