import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MEMBER_AVAILABILITY, type TeamMember } from './team-model';
import type { MemberMetrics } from '@/lib/team-metrics-model';
import { mobilePalette as C } from './mobile-ui';

export function MobileTeamCard({ member, metrics, loading, avatar, onOpen }: { member: TeamMember; metrics?: MemberMetrics; loading: boolean; avatar: ReactNode; onOpen: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const availability = MEMBER_AVAILABILITY[member.availability];
  const count = (value: number | null | undefined) => loading ? '…' : value == null ? '—' : String(value);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Ver perfil de ${member.name}`} onPress={onOpen} style={themeStyle(({ pressed }) => [s.card, pressed && s.pressed])}>
    <View style={themeStyle(s.heading)}>{avatar}<View style={themeStyle(s.identity)}><Text style={themeStyle(s.name)}>{member.name}</Text><Text style={themeStyle(s.role)}>{member.role || 'Sin especialidad'}</Text></View><Ionicons name="chevron-forward" size={18} color={themeColor("#A69DBF")} /></View>
    <View style={themeStyle(s.footer)}><View style={themeStyle([s.badge, { backgroundColor: availability.tint }])}><View style={themeStyle([s.dot, { backgroundColor: availability.dot }])} /><Text style={themeStyle([s.availability, { color: availability.color }])}>{availability.label}</Text></View><View style={themeStyle(s.stats)}><Text style={themeStyle(s.stat)}><Text style={themeStyle(s.value)}>{count(metrics?.patients)}</Text> pacientes</Text><Text style={themeStyle(s.stat)}><Text style={themeStyle(s.value)}>{count(metrics?.appointments)}</Text> citas hoy</Text></View></View>
  </Pressable>;
}
const s = StyleSheet.create({ card: { borderRadius: 16, borderWidth: 1, borderColor: C.border, backgroundColor: '#FFFFFF', padding: 14, minHeight: 120, gap: 14, justifyContent: 'center' }, pressed: { opacity: 0.65 }, heading: { flexDirection: 'row', alignItems: 'center', gap: 10 }, identity: { flex: 1, minWidth: 0, gap: 4 }, name: { color: C.ink, fontSize: 14, fontWeight: '600', lineHeight: 19 }, role: { color: C.muted, fontSize: 11, lineHeight: 17 }, footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, borderTopWidth: 1, borderColor: '#F2F1F7', paddingTop: 11 }, badge: { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 5 }, dot: { width: 5, height: 5, borderRadius: 3 }, availability: { fontSize: 10, fontWeight: '500' }, stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, stat: { color: C.muted, fontSize: 10 }, value: { color: C.primary, fontWeight: '600', fontSize: 11 } });
