import { appColor } from '@/components/app-colors';
import { Redirect, Slot } from 'expo-router';
import { useState } from 'react';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';

import { DashboardSidebar } from '@/components/dashboard-sidebar';
import { ClinicProvider, useClinicStore } from '@/components/clinic-store';
import { FloatingMobilePromo } from '@/components/floating-mobile-promo';
import { NativeThemeProvider } from '@/components/native-theme';
import { AccountAppearance } from '@/components/account-appearance';
import { RouteScrollReset } from '@/components/route-scroll-reset';
import { AuthLoading, useAuth } from '@/components/auth-provider';
import { NativeAppNavigation } from '@/components/native-app-navigation';
import { ClinicAccessGate } from '@/components/clinic-access';

export default function AppLayout() {
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const mobile = width < 768;
  const { session, loading, recovery } = useAuth();
  if (loading) return <AuthLoading />;
  if (!session) return <Redirect href="/" />;
  if (recovery) return <Redirect href="/restablecer-clave" />;
  if (Platform.OS !== 'web') {
    return <ClinicAccessGate key={session.user.id} user={session.user}><ClinicProvider user={session.user}><NativeAppearance /></ClinicProvider></ClinicAccessGate>;
  }

  return (
    <ClinicAccessGate key={session.user.id} user={session.user}><ClinicProvider user={session.user}><AccountAppearance /><View style={[styles.container, mobile && { flexDirection: 'column' }]}>
      {mobile ? <View style={styles.mobileHeader}><Pressable accessibilityRole="button" accessibilityLabel={menuOpen ? 'Cerrar navegación' : 'Abrir navegación'} accessibilityState={{ expanded: menuOpen }} onPress={() => setMenuOpen(value => !value)} style={styles.menuButton}><Ionicons name={menuOpen ? 'close' : 'menu-outline'} size={23} color={appColor('#52525B')} /></Pressable><Text style={styles.mobileBrand}>Odrix</Text></View> : <View style={styles.sidebarWrap}><DashboardSidebar compact={width < 1200} /></View>}
      {mobile && menuOpen && <View style={styles.drawerLayer}><Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú de navegación" onPress={() => setMenuOpen(false)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.35)' }]} /><View style={styles.drawer}><DashboardSidebar onNavigate={() => setMenuOpen(false)} /></View></View>}
      <View testID="app-content" style={styles.content}>
        <RouteScrollReset />
        <Slot />
      </View>
      <FloatingMobilePromo />
    </View></ClinicProvider></ClinicAccessGate>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: appColor('#F8F9FC', 'surface'), flex: 1, flexDirection: 'row', height: '100vh', minHeight: 0 } as any,
  sidebarWrap: { zIndex: 20, flexGrow: 0, flexShrink: 0 },
  content: { flex: 1, minWidth: 0, minHeight: 0 },
  mobileHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: appColor('#FFFFFF', 'surface'), borderBottomWidth: 1, borderColor: appColor('#E4E4E7', 'border') },
  mobileBrand: { fontFamily: 'Inter', fontSize: 19, fontWeight: '700', color: appColor('#18181B') },
  menuButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  drawerLayer: { position: 'absolute', top: 61, bottom: 0, left: 0, right: 0, zIndex: 50 },
  drawer: { width: 232, maxWidth: '85%', height: '100%', backgroundColor: appColor('#F4F4F7', 'surface') },
});

function NativeAppearance() {
  const { profile } = useClinicStore();
  return <NativeThemeProvider theme={profile.theme}><NativeAppNavigation /></NativeThemeProvider>;
}
