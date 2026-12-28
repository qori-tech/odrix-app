import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { listTeamInvitations, revokeTeamInvitation } from '@/lib/team-invitation-repository';
import { invitationDeliveryLabel, invitationError, type TeamInvitation } from '@/lib/team-invitation-model';
import { useActiveClinic } from './clinic-access';
import { appColor } from './app-colors';
import { ClinicalRefreshButton } from './clinical-section-ui';

export function TeamInvitationsPanel({ revision }: { revision: number }) {
  const { clinic } = useActiveClinic();
  const [attempt, setAttempt] = useState(0);
  const [snapshot,setSnapshot]=useState<{key:string;rows:TeamInvitation[];now:number}>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const key=clinic.id+':'+revision+':'+attempt;
  const rows=snapshot?.key===key?snapshot.rows:[];
  const pending=busy||snapshot?.key!==key;
  useEffect(() => { let active = true; void listTeamInvitations(clinic.id).then(value => { if (active) { setSnapshot({key,rows:value,now:Date.now()});setError(''); } }).catch(failure => { if (active) {setSnapshot({key,rows:[],now:Date.now()});setError(invitationError(failure));} }).finally(() => { if (active) setBusy(false); });return () => { active = false; }; }, [clinic.id, key]);
  return <View style={{ gap: 12, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border') }}>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}><Text style={{ fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: appColor('#18181B', 'text') }}>Invitaciones pendientes · {rows.length}</Text><ClinicalRefreshButton accessibilityLabel="Actualizar invitaciones" loading={pending} onPress={() => setAttempt(value => value + 1)} /></View>
    {!!error && <Text accessibilityRole="alert" style={{ color: appColor('#BE123C', 'text') }}>{error}</Text>}
    {!rows.length && !pending && !error && <Text style={{ color: appColor('#71717A', 'text'), fontSize: 12 }}>Las nuevas invitaciones aparecerán aquí hasta que se acepten.</Text>}
    {rows.map(row => <View key={row.id} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><View style={{ flex: 1, minWidth: 160, gap: 4 }}><Text style={{ color: appColor('#18181B', 'text'), fontWeight: '500' }}>{row.name}</Text><Text style={{ color: appColor('#71717A', 'text'), fontSize: 12 }}>{row.email} · {new Date(row.expires_at).getTime() <= (snapshot?.now??0) ? 'Vencida' : invitationDeliveryLabel(row.delivery)}</Text></View><Pressable accessibilityRole="button" accessibilityLabel={`Revocar invitación de ${row.name}`} disabled={pending} onPress={async () => { setBusy(true);try { await revokeTeamInvitation(row.id);setAttempt(value => value + 1); } catch (failure) { setError(invitationError(failure));setBusy(false); } }} style={{ padding: 10 }}><Text style={{ color: appColor('#BE123C', 'text'), fontSize: 12 }}>Revocar</Text></Pressable></View>)}
  </View>;
}
