import { useNativeTheme } from '@/components/native-theme';
import { MobileTeamCard } from '@/components/mobile-team-card';
import { withMobileStyles, AdaptiveFilterRow } from '@/components/mobile-style-adapter';
import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo, useState } from 'react';
import { Platform, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { RemoveMemberConfirmation } from '@/components/remove-member-confirmation';
import { TeamInvitationsPanel } from '@/components/team-invitations-panel';
import { inviteTeamMember, revokeTeamInvitation } from '@/lib/team-invitation-repository';
import { invitationError, teamInvitationOutcome } from '@/lib/team-invitation-model';
import { useActiveClinic } from '@/components/clinic-access';
import { MemberAvatar } from '@/components/member-avatar';
import { AppTopBar } from '@/components/app-topbar';
import { PageHeader } from '@/components/dashboard-header';
import { useClinicStore } from '@/components/clinic-store';
import { NewMemberModal } from '@/components/new-member-modal';
import { MEMBER_AVAILABILITY as AVAILABILITY, type TeamMember as Member } from '@/components/team-model';
import { useClinicTeamMetrics } from '@/components/use-clinic-team-metrics';
import type { MemberMetrics } from '@/lib/team-metrics-model';
type AvailabilityKey = keyof typeof AVAILABILITY;

export default function EquipoScreen() {
  const { themeStyle, themeColor } = useNativeTheme();
  const { members: TEAM, roles, rolesLoading, rolesError, teamLoading, teamError, canManageTeam, canAddTeam, canRemoveTeam, removeTeamMember, reloadTeam, saveTeamMember } = useClinicStore();
  const {clinic}=useActiveClinic();
  const [invitationRevision,setInvitationRevision]=useState(0);
  const { metrics, metricsLoading, metricsError, reloadMetrics } = useClinicTeamMetrics();
  const metricsByMember = useMemo(() => new Map(metrics?.members.map(row => [row.user_id, row]) ?? []), [metrics]);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Member | undefined>();
  const [message, setMessage] = useState('');
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [filter, setFilter] = useState<AvailabilityKey | 'todos'>('todos');
  const [gridWidth, setGridWidth] = useState(0);
  const [removing,setRemoving]=useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = TEAM.find(member => member.id === selectedId) ?? null;
  const setSelected = (member: Member | null) => setSelectedId(member?.id ?? null);
  const columns = Math.max(1, Math.min(4, Math.floor((gridWidth + 16) / 276)));
  const cardWidth = gridWidth > 0 ? Math.floor((gridWidth - (columns - 1) * 16) / columns) : '100%';

  const results = useMemo(() => {
    const normalize = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const term = normalize(query.trim());
    return TEAM.filter(
      (member) =>
        (filter === 'todos' || member.availability === filter) &&
        normalize(`${member.name} ${member.role}`).includes(term),
    );
  }, [query, filter, TEAM]);

  return (
    <ScrollView accessibilityLabel="Página de equipo" style={themeStyle({ flex: 1 })} contentContainerStyle={themeStyle(styles.page)} keyboardShouldPersistTaps="handled">
      <PageHeader title="Equipo" action={<AppTopBar actionOnly actionLabel="Invitar miembro" actionIcon="person-add-outline" disabled={!canAddTeam || teamLoading || !!teamError || rolesLoading || !!rolesError} onAction={() => { setEditing(undefined);setCreating(true); setMessage(''); }} />} />
      <View style={themeStyle(styles.resultRow)}><Text style={themeStyle(styles.muted)}>{teamLoading?'Consultando equipo…':!canManageTeam?'Equipo de solo lectura.':'Disponibilidad indicada manualmente.'}</Text><Pressable accessibilityRole="button" disabled={teamLoading||metricsLoading||creating} onPress={()=>{setMessage('');void Promise.allSettled([reloadTeam(),reloadMetrics()]);}}><Text style={themeStyle(styles.profileText)}>{metricsLoading ? 'Consultando estadísticas…' : 'Recargar equipo'}</Text></Pressable></View>
      {!!teamError&&<Text accessibilityRole="alert" style={themeStyle(styles.muted)}>{teamError}</Text>}
      {!!metricsError&&<Text accessibilityRole="alert" style={themeStyle(styles.muted)}>{metricsError}</Text>}
      {!!rolesError&&canAddTeam&&<Text accessibilityRole="alert" style={themeStyle(styles.muted)}>{rolesError} Recarga los roles en Configuración.</Text>}
      {!!message && <View style={themeStyle({ flexDirection: 'row', gap: 10, alignItems: 'center', padding: 12, backgroundColor: appColor('#EDF8F0', 'surface'), borderRadius: 10 })}><Ionicons name="checkmark-circle" size={18} color={themeColor(appColor('#15803D', 'text'))} /><Text accessibilityLiveRegion="polite" style={themeStyle({ flex: 1, fontFamily: 'Inter', fontSize: 12, color: appColor('#15803D', 'text') })}>{message}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar confirmación" onPress={() => setMessage('')}><Ionicons name="close" size={17} color={themeColor(appColor('#15803D', 'text'))} /></Pressable></View>}

      {canAddTeam&&<TeamInvitationsPanel revision={invitationRevision}/>}<View style={themeStyle(styles.header)}>
        <AdaptiveFilterRow accessibilityRole="tablist" style={themeStyle(styles.filters)}>
          {(['todos', 'disponible', 'consulta', 'ausente'] as const).map(key => {
            const status = key === 'todos' ? null : AVAILABILITY[key];
            const count = key === 'todos' ? TEAM.length : TEAM.filter(member => member.availability === key).length;
            const active = filter === key;
            return <Pressable key={key} accessibilityRole="tab" accessibilityState={{ selected: active }} onPress={() => setFilter(key)} style={themeStyle([styles.filter, active && styles.filterActive])}>
              {status && <View style={themeStyle([styles.badgeDot, { backgroundColor: status.dot }])} />}
              <Text style={themeStyle([styles.filterText, active && styles.filterTextActive])}>{status ? (key === 'disponible' ? 'Disponibles' : key === 'ausente' ? 'Ausentes' : status.label) : 'Todo el equipo'}</Text>
              <Text style={themeStyle([styles.filterCount, active && styles.filterTextActive])}>{count}</Text>
            </Pressable>;
          })}
        </AdaptiveFilterRow>

        <View style={themeStyle([styles.search, focused && styles.searchFocused])}>
          <Ionicons color={themeColor(appColor('#71717A', 'text'))} name="search-outline" size={18} />
          <TextInput
            accessibilityLabel="Buscar miembro o especialidad"
            onBlur={() => setFocused(false)}
            onChangeText={setQuery}
            onFocus={() => setFocused(true)}
            placeholder="Buscar miembro o especialidad"
            placeholderTextColor={themeColor(appColor('#A1A1AA', 'text'))}
            style={themeStyle(styles.searchInput)}
            value={query}
          />
          {query.length > 0 && (
            <Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" hitSlop={8} onPress={() => setQuery('')}>
              <Ionicons color={themeColor(appColor('#A1A1AA', 'text'))} name="close-circle" size={17} />
            </Pressable>
          )}
        </View>
      </View>

      <View style={themeStyle(styles.resultRow)}><Text style={themeStyle(styles.subtitle)}>{results.length === TEAM.length ? TEAM.length : `${results.length} de ${TEAM.length}`} miembros</Text>{metrics && <Text style={themeStyle(styles.demo)}>{metrics.today.split('-').reverse().join('/')} · {metrics.timezone}{!metrics.permissions.patients || !metrics.permissions.agenda ? ' · — Sin permiso' : ''}</Text>}</View>
      <View onLayout={event => setGridWidth(event.nativeEvent.layout.width)} style={themeStyle(styles.grid)}>
        {results.length === 0 && !teamLoading && !teamError ? (
          <View style={themeStyle(styles.empty)}>
            <Ionicons color={themeColor(appColor('#A1A1AA', 'text'))} name="people-outline" size={28} />
            <Text style={themeStyle(styles.emptyTitle)}>Sin resultados</Text>
            <Text style={themeStyle(styles.emptyText)}>Prueba con otro nombre o especialidad.</Text>
          </View>
        ) : (
          results.map((member) => <View key={member.id} style={themeStyle({ width: cardWidth })}><MemberCard member={member} metrics={metricsByMember.get(member.id)} loading={metricsLoading} onOpen={() => setSelected(member)} /></View>)
        )}
      </View>
      <Modal visible={selected !== null} transparent animationType="fade" onRequestClose={() => {if(!removing)setSelected(null);}}>
        <Pressable accessibilityLabel="Cerrar perfil" style={themeStyle(styles.overlay)} onPress={() => {if(!removing)setSelected(null);}}>
          {selected && <Pressable accessibilityViewIsModal style={themeStyle(styles.profile)} onPress={event => event.stopPropagation()}>
            <View style={themeStyle(styles.profileHeader)}><Text style={themeStyle(styles.name)}>Perfil del equipo</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar perfil" disabled={removing} onPress={() => setSelected(null)} style={themeStyle(styles.close)}><Ionicons name="close" size={22} color={themeColor(appColor('#71717A', 'text'))} /></Pressable></View>
            <ScrollView style={themeStyle({flexShrink:1})} contentContainerStyle={themeStyle({gap:16})} keyboardShouldPersistTaps="handled"><MemberAvatar memberId={selected.id} name={selected.name} initials={selected.initials} />
            <View style={themeStyle(styles.identity)}><Text style={themeStyle(styles.profileName)}>{selected.name}</Text><Text style={themeStyle(styles.role)}>{selected.role}</Text></View>
            <View style={themeStyle([styles.badge, { alignSelf: 'flex-start', backgroundColor: AVAILABILITY[selected.availability].tint }])}><View style={themeStyle([styles.badgeDot, { backgroundColor: AVAILABILITY[selected.availability].dot }])} /><Text style={themeStyle([styles.badgeText, { color: AVAILABILITY[selected.availability].color }])}>{AVAILABILITY[selected.availability].label}</Text></View>
            {!!selected.email && <View style={themeStyle({ flexDirection: 'row', alignItems: 'center', gap: 8 })}><Ionicons name="mail-outline" size={16} color={themeColor(appColor('#92929F', 'text'))} /><Text style={themeStyle(styles.muted)}>{selected.email}</Text></View>}
            {!!selected.phone && <View style={themeStyle({ flexDirection: 'row', alignItems: 'center', gap: 8 })}><Ionicons name="call-outline" size={16} color={themeColor(appColor('#92929F', 'text'))} /><Text style={themeStyle(styles.muted)}>{selected.phone}</Text></View>}
            <MemberStatistics metrics={metricsByMember.get(selected.id)} loading={metricsLoading} />
            {!!metricsError && <Text accessibilityRole="alert" style={themeStyle(styles.muted)}>{metricsError}</Text>}
            <Pressable accessibilityRole="button" accessibilityLabel={`Editar miembro ${selected.name}`} disabled={removing||!canManageTeam||teamLoading||!!teamError||(selected.isOwner&&!canAddTeam)} onPress={()=>{setEditing(selected);setSelected(null);setCreating(true);setMessage('');}}><Text style={themeStyle(styles.profileText)}>Editar miembro</Text></Pressable>
            {canRemoveTeam&&selected.id!==clinic.owner_id&&!selected.isOwner&&<RemoveMemberConfirmation key={selected.id} member={selected} onBusyChange={setRemoving} onRemove={async()=>{await removeTeamMember(selected);setSelected(null);setMessage(`${selected.name}: acceso retirado de la clínica.`);setInvitationRevision(value=>value+1);void reloadMetrics();}}/>}</ScrollView>
          </Pressable>}
        </Pressable>
      </Modal>
      {creating && <NewMemberModal onInvite={async(draft,requestId,roleId)=>{try{const result=await inviteTeamMember(clinic.id,requestId,roleId,draft);const outcome=teamInvitationOutcome(result.delivery);if(outcome.action==='link'){try{await revokeTeamInvitation(result.id);}catch{/* No access was granted; the pending attempt can still be revoked from the panel. */}setInvitationRevision(value=>value+1);return 'existing_account' as const;}setInvitationRevision(value=>value+1);if(outcome.action==='retry')throw new Error(outcome.message);setCreating(false);setMessage(outcome.message);return 'sent' as const;}catch(failure){if(failure instanceof Error)throw failure;throw new Error(invitationError(failure));}}} member={editing} roles={roles} onClose={() => {setCreating(false);setEditing(undefined);}} onSave={async(draft,requestId,roleId) => { const saved=await saveTeamMember(draft,requestId,roleId,editing);setQuery('');setFilter('todos');setCreating(false);setEditing(undefined);setMessage(`${saved.name}: ${editing?'datos guardados.':'añadido con acceso a la clínica.'}`);void reloadMetrics(); }} />}
    </ScrollView>
  );
}

function MemberCard({ member, metrics, loading, onOpen }: { member: Member; metrics?: MemberMetrics; loading: boolean; onOpen: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [hovered, setHovered] = useState(false);
  const availability = AVAILABILITY[member.availability];
  if (Platform.OS !== 'web') return <MobileTeamCard member={member} metrics={metrics} loading={loading} onOpen={onOpen} avatar={<MemberAvatar memberId={member.id} name={member.name} initials={member.initials} size={42} />} />;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ver perfil de ${member.name}`}
      onPress={onOpen}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={themeStyle(styles.cardWrap)}>
      <View style={themeStyle([styles.card, hovered && styles.cardHovered])}>
        <View style={themeStyle(styles.cardTop)}>
        <View style={themeStyle(styles.avatarWrap)}>
          <MemberAvatar memberId={member.id} name={member.name} initials={member.initials} />
          <View style={themeStyle([styles.avatarStatus, { backgroundColor: availability.dot }])} />
        </View>
        <View style={themeStyle([styles.badge, { backgroundColor: availability.tint }])}>
          <View style={themeStyle([styles.badgeDot, { backgroundColor: availability.dot }])} />
          <Text style={themeStyle([styles.badgeText, { color: availability.color }])}>{availability.label}</Text>
        </View>
        </View>

        <View style={themeStyle(styles.identity)}>
          <Text numberOfLines={1} style={themeStyle(styles.name)}>
            {member.name}
          </Text>
          <Text numberOfLines={1} style={themeStyle(styles.role)}>
            {member.role}
          </Text>
        </View>

        <MemberStatistics metrics={metrics} loading={loading} />

        <View style={themeStyle(styles.footer)}>
          <Text style={themeStyle(styles.demo)}>Miembro de la clínica</Text>
          <View style={themeStyle(styles.profileLink)}>
            <Text style={themeStyle([styles.profileText, hovered && styles.profileTextHovered])}>Ver perfil</Text>
            <Ionicons color={themeColor(hovered ? appColor('#6D5DFB', 'text') : appColor('#A1A1AA', 'text'))} name="arrow-forward" size={14} />
          </View>
        </View>
      </View>
    </Pressable>
  );
}

function MemberStatistics({ metrics, loading }: { metrics?: MemberMetrics; loading: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  return <View style={themeStyle(styles.stats)}>{([
    { key: 'patients', label: 'Pacientes asignados', icon: 'people-outline' },
    { key: 'appointments', label: 'Citas hoy', icon: 'calendar-outline' },
  ] as const).map(({ key, label, icon }) => {
    const value = metrics?.[key];
    const description = value === null ? 'sin permiso' : value === undefined ? loading ? 'consultando' : 'no disponible' : String(value);
    return <View key={key} style={themeStyle(styles.stat)} accessible accessibilityLabel={`${label}: ${description}`}>
      <Ionicons name={icon} size={16} color={themeColor(appColor('#A1A1AA', 'text'))} />
      <Text style={themeStyle(styles.statValue)}>{value ?? '—'}</Text><Text style={themeStyle(styles.statLabel)}>{label}</Text>
    </View>;
  })}</View>;
}

// Colors follow DESIGN.md: canvas #F8F9FC, surface #FFFFFF, primary #6D5DFB,
// ink #18181B, ink-subtle #71717A, ink-tertiary #A1A1AA, hairline #E4E4E7.
const baseStyles = StyleSheet.create({
  muted: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 12, lineHeight: 18, flexShrink: 1 },
  page: { flexGrow: 1, gap: 24, paddingHorizontal: 32, paddingVertical: 28 },

  header: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 16, justifyContent: 'space-between' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: 'transparent' },
  filterActive: { backgroundColor: appColor('#FFFFFF', 'surface'), borderColor: appColor('#E4E4E7', 'border') },
  filterText: { fontFamily: 'Inter', fontSize: 12, color: appColor('#71717A', 'text') },
  filterTextActive: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' },
  filterCount: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text'), backgroundColor: appColor('#F4F3F8', 'surface'), borderRadius: 5, paddingHorizontal: 6, paddingVertical: 2 },
  resultRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  demo: { fontFamily: 'Inter', fontSize: 11, color: appColor('#92929F', 'text'), lineHeight: 16 },
  headerInfo: { gap: 8 },
  title: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '600', letterSpacing: -0.6 },
  subtitleRow: { alignItems: 'center', flexDirection: 'row', gap: 10 },
  availablePill: {
    alignItems: 'center',
    backgroundColor: appColor('#DCFCE7', 'surface'),
    borderRadius: 10,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  availableDot: { backgroundColor: appColor('#16A34A', 'surface'), borderRadius: 9999, height: 6, width: 6 },
  availableText: { color: appColor('#15803D', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '600' },
  subtitle: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },

  search: {
    alignItems: 'center',
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 9999,
    borderWidth: 1,
    flexDirection: 'row',
    flexGrow: 1,
    gap: 10,
    height: 44,
    maxWidth: 360,
    paddingHorizontal: 18,
  },
  searchFocused: { borderColor: appColor('#D4D4D8', 'border'), boxShadow: '0 0 0 2px rgba(109, 93, 251, 0.4)' } as any,
  searchInput: { color: appColor('#18181B', 'text'), flex: 1, fontFamily: 'Inter', fontSize: 14, outlineStyle: 'none' } as any,

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, paddingBottom: 8 },
  cardWrap: { width: '100%' },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  card: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 16,
    borderWidth: 1,
    gap: 20,
    padding: 20,
  },
  cardHovered: { borderColor: appColor('#D4D4D8', 'border'), boxShadow: '0 4px 16px rgba(24, 24, 27, 0.08)' } as any,

  avatarWrap: { alignSelf: 'flex-start', position: 'relative' },
  avatar: {
    alignItems: 'center',
    backgroundColor: appColor('#EEECFF', 'surface'),
    borderRadius: 9999,
    height: 46,
    justifyContent: 'center',
    width: 46,
  },
  avatarText: { color: appColor('#6D5DFB', 'text'), fontFamily: 'Inter', fontSize: 15, fontWeight: '600' },
  avatarStatus: {
    borderColor: appColor('#FFFFFF', 'border'),
    borderRadius: 9999,
    borderWidth: 2,
    bottom: 0,
    height: 14,
    position: 'absolute',
    right: 0,
    width: 14,
  },

  identity: { gap: 5, minHeight: 45 },
  name: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 15, fontWeight: '600' },
  role: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },

  stats: { flexDirection: 'row', gap: 12 },
  stat: {
    alignItems: 'flex-start',
    backgroundColor: appColor('#F8F9FC', 'surface'),
    borderRadius: 8,
    flex: 1,
    gap: 4,
    padding: 12,
  },
  statValue: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '600', letterSpacing: -0.6 },
  statLabel: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 11 },

  footer: {
    alignItems: 'center',
    borderTopColor: appColor('#F1F1F3', 'border'),
    borderTopWidth: 1,
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'space-between',
    paddingTop: 12,
  },
  badge: {
    alignItems: 'center',
    borderRadius: 9999,
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeDot: { borderRadius: 9999, height: 6, width: 6 },
  badgeText: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600' },
  profileLink: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  profileText: { color: appColor('#6D5DFB', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },
  profileTextHovered: { color: appColor('#6D5DFB', 'text') },

  empty: { alignItems: 'center', flex: 1, gap: 6, paddingVertical: 48 },
  emptyTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 15, fontWeight: '600', marginTop: 4 },
  emptyText: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13 },
  overlay: { flex: 1, backgroundColor: 'rgba(24,24,27,0.3)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  profile: { width: '100%', maxWidth: 440, maxHeight: '90%', padding: 24, borderRadius: 20, backgroundColor: appColor('#FFFFFF', 'surface'), gap: 20 },
  profileHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  close: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 10 },
  profileName: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 24, fontWeight: '600' },
});

const styles = withMobileStyles(baseStyles, {
  page: { paddingHorizontal: 18, paddingVertical: 18, gap: 16, backgroundColor: '#F8F9FC' }, header: { flexDirection: 'column', alignItems: 'stretch', gap: 12 }, filters: { gap: 7 }, filter: { minHeight: 44, borderRadius: 14, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#ECECF1', paddingHorizontal: 12 }, filterActive: { backgroundColor: '#EEECFF', borderColor: '#E1DAFF' }, filterText: { fontSize: 11 }, filterCount: { fontSize: 10 },
  search: { width: '100%', maxWidth: '100%', height: 48, flexGrow: 0, borderRadius: 15, paddingHorizontal: 14, borderColor: '#ECECF1' }, searchInput: { fontSize: 12, minWidth: 0 }, searchFocused: { borderColor: '#6D5DFB', boxShadow: undefined },
  grid: { gap: 12 }, card: { padding: 16, gap: 12, borderColor: '#ECECF1', borderRadius: 16 }, identity: { minHeight: 38, gap: 4 }, name: { fontSize: 15 }, role: { fontSize: 12, lineHeight: 18 }, stat: { padding: 10, borderRadius: 12, backgroundColor: '#F5F3FF' }, statValue: { fontSize: 22 }, statLabel: { fontSize: 10 }, stats: { gap: 10 }, footer: { paddingTop: 10 }, profileLink: { minHeight: 44, justifyContent: 'center' }, profileText: { fontSize: 12 }, subtitle: { fontSize: 11 }, demo: { fontSize: 10 },
  empty: { width: '100%', minHeight: 180, padding: 24 }, emptyTitle: { fontSize: 16 }, emptyText: { fontSize: 12 }, overlay: { padding: 10 }, profile: { width: '100%', maxWidth: '100%', padding: 18, borderRadius: 22, maxHeight: '94%' }, close: { width: 44, height: 44, borderRadius: 14 }, profileName: { fontSize: 20 },
});
