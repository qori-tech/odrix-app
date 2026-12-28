import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import { useAuth } from './auth-provider';

export function SignOutButton({ collapsed = false, onSignOut }: { collapsed?: boolean; onSignOut?: () => void }) {
  const { signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [showLabel, setShowLabel] = useState(false);
  const [error, setError] = useState('');
  return <View><Pressable accessibilityRole="button" accessibilityLabel="Cerrar sesión" accessibilityState={{ disabled: busy, busy }} disabled={busy}
    onHoverIn={() => setShowLabel(true)} onHoverOut={() => setShowLabel(false)} onFocus={() => setShowLabel(true)} onBlur={() => setShowLabel(false)}
    onPress={async () => {
      if (busy) return;
      setBusy(true); setError('');
      try { await signOut(); onSignOut?.(); }
      catch { setError('No se pudo cerrar la sesión. Inténtalo de nuevo.'); }
      finally { setBusy(false); }
    }}
    style={({ hovered, pressed }) => [s.button, collapsed && s.collapsed, (hovered || pressed) && s.hovered, busy && { opacity: 0.5 }]}>
    <Ionicons name="log-out-outline" size={17} color={appColor('#BE3948')} />
    {!collapsed && <Text style={s.label}>{busy ? 'Cerrando…' : 'Cerrar sesión'}</Text>}
    {collapsed && showLabel && <View pointerEvents="none" style={s.tooltip}><Text style={s.tooltipText}>Cerrar sesión</Text></View>}
  </Pressable>{!!error && <Text accessibilityRole="alert" style={{ fontFamily: 'Inter', fontSize: 11, lineHeight: 16, color: appColor('#BE3948'), paddingHorizontal: 14, paddingBottom: 8 }}>{error}</Text>}</View>;
}

const s = StyleSheet.create({
  button: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  collapsed: { justifyContent: 'center', paddingHorizontal: 0 },
  hovered: { backgroundColor: appColor('#FFF0F1', 'surface') },
  label: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', lineHeight: 17, color: appColor('#BE3948') },
  tooltip: { position: 'absolute', left: '100%', marginLeft: 12, width: 120, paddingHorizontal: 10, paddingVertical: 7, borderRadius: 7, backgroundColor: appColor('#18181B', 'surface'), zIndex: 100 },
  tooltipText: { fontFamily: 'Inter', fontSize: 12, color: '#FFFFFF' },
});
