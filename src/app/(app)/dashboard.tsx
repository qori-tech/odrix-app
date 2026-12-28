import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useClinicStore } from '@/components/clinic-store';
import { dashboardAlerts, dashboardExportRows, activityTime, type DashboardAlert } from '@/lib/dashboard-model';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { DashboardHeader } from '@/components/dashboard-header';
import { DashboardStatistics } from '@/components/dashboard-statistics';

function formatToday(value:string) {
  const date = new Date(value+'T12:00:00Z').toLocaleDateString('es-ES', {
    timeZone:'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return date.charAt(0).toUpperCase() + date.slice(1);
}

export default function DashboardScreen() {
  const {dashboardData:data,dashboardLoading,dashboardError,reloadDashboard}=useClinicStore();
  useFocusEffect(useCallback(()=>{void reloadDashboard();},[reloadDashboard]));
  const today=data?formatToday(data.today):'';
  const number=(value:number|null|undefined)=>value==null?'—':String(value);
  const difference=(current:number|null|undefined,previous:number|null|undefined)=>current==null||previous==null?'Sin acceso':current===previous?'Igual que ayer':`${Math.abs(current-previous)} ${current>previous?'más':'menos'} que ayer`;
  type Stat={label:string;icon:keyof typeof Ionicons.glyphMap;tint:string;color:string;value:string;trend:{icon:keyof typeof Ionicons.glyphMap;text:string;color:string}};
  const violet=appColor('#6D5DFB','text'),muted=appColor('#71717A','text');
  const STATS:Stat[]=[
   {label:'Citas hoy',icon:'calendar-outline',tint:appColor('#EEECFF','surface'),color:violet,value:number(data?.metrics.appointments_today),trend:{icon:'calendar-outline',text:difference(data?.metrics.appointments_today,data?.metrics.appointments_yesterday),color:muted}},
   {label:'Pendientes hoy',icon:'hourglass-outline',tint:appColor('#FEF3C7','surface'),color:appColor('#D97706','text'),value:number(data?.metrics.pending_today),trend:{icon:'alert-circle',text:data?.metrics.pending_today==null?'Sin acceso':'Sin confirmar',color:muted}},
   {label:'Pacientes',icon:'people-outline',tint:appColor('#EEECFF','surface'),color:violet,value:number(data?.metrics.patients),trend:{icon:'people-outline',text:data?.metrics.patients_month==null?'Sin acceso':`${data.metrics.patients_month} nuevos este mes`,color:muted}},
   {label:'Canceladas hoy',icon:'close-circle-outline',tint:appColor('#FEE2E2','surface'),color:appColor('#DC2626','text'),value:number(data?.metrics.cancelled_today),trend:{icon:'calendar-outline',text:difference(data?.metrics.cancelled_today,data?.metrics.cancelled_yesterday),color:muted}},
  ];
  const ALERTS=dashboardAlerts(data).map(alert=>({...alert,color:alert.id==='unconfirmed'?appColor('#B45309','text'):alert.id==='budgets'?appColor('#BE3948','text'):violet,tint:alert.id==='unconfirmed'?appColor('#FFF7E6','surface'):alert.id==='budgets'?appColor('#FFF0F1','surface'):appColor('#EEECFF','surface')}));
  const ACTIVITY=(data?.activity??[]).map(entry=>({...entry,initials:entry.name.split(/\s+/).filter(Boolean).map(p=>p[0]).slice(0,2).join('').toUpperCase(),time:activityTime(entry.at,data!.generated_at),icon:(entry.kind==='patient'?'person-add-outline':entry.kind==='payment'?'wallet-outline':'calendar-outline') as keyof typeof Ionicons.glyphMap,color:entry.kind==='payment'?appColor('#15803D','text'):violet,tint:entry.kind==='payment'?appColor('#EDF8F0','surface'):appColor('#EEECFF','surface')}));

  return (
    <ScrollView accessibilityLabel="Página de inicio" contentContainerStyle={styles.page}>
      <DashboardHeader today={today} stats={data?dashboardExportRows(data):undefined} alerts={ALERTS} />
      <View style={styles.panelHeading}><Text accessibilityLiveRegion="polite" style={styles.alertDetail}>{dashboardLoading?'Actualizando…':data?`Actualizado a las ${new Date(data.generated_at).toLocaleTimeString('es-ES',{timeZone:data.timezone,hour:'2-digit',minute:'2-digit'})} · Hora de tu clínica`:'Resumen no disponible'}</Text><Pressable accessibilityRole="button" disabled={dashboardLoading} onPress={()=>void reloadDashboard()}><Text style={styles.countText}>Actualizar dashboard</Text></Pressable></View>
      {!!dashboardError&&<Text accessibilityRole="alert" style={styles.alertDetail}>{dashboardError}{data?' Se muestra la última consulta confirmada.':''}</Text>}

      <View style={styles.body}>
        <View style={styles.mainColumn}>
          <View style={styles.statsRow}>
            {STATS.map((stat) => (
              <View key={stat.label} style={styles.statCard}>
                <View style={styles.statTop}>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                  <View style={[styles.statBadge, { backgroundColor: stat.tint }]}>
                    <Ionicons color={stat.color} name={stat.icon} size={16} />
                  </View>
                </View>
                <Text style={styles.statValue}>{stat.value}</Text>
                <View style={styles.statTrend}>
                  <Ionicons color={stat.trend.color} name={stat.trend.icon} size={13} />
                  <Text style={[styles.statTrendText, { color: stat.trend.color }]}>{stat.trend.text}</Text>
                </View>
              </View>
            ))}
          </View>

          {data&&<DashboardStatistics periods={data.periods} />}

        </View>

        <View style={styles.sideColumn}>
          <View style={[styles.card, styles.attentionCard]}>
            <View style={styles.panelHeading}>
              <CardHeader icon="warning-outline" title="Atención requerida" />
              <View style={styles.countBadge}><Text style={styles.countText}>{ALERTS.reduce((sum, alert) => sum + alert.count, 0)} tareas</Text></View>
            </View>
            <View style={styles.attentionBar} accessibilityLabel={ALERTS.map(alert=>`${alert.count} ${alert.label}`).join('; ')}>
              {ALERTS.map(alert => <View key={alert.label} style={{ flex: alert.count, backgroundColor: alert.color }} />)}
            </View>
            <View style={styles.alerts}>
              {!ALERTS.length&&<Text style={styles.alertDetail}>{data?'Sin pendientes en tus módulos visibles.':'Consulta el resumen para ver los pendientes.'}</Text>}
              {ALERTS.map((alert) => (
                <AlertRow key={alert.label} alert={alert} />
              ))}
            </View>
          </View>

            <View style={[styles.card, styles.recentCard]}>
              <View style={styles.panelHeading}><CardHeader icon="time-outline" title="Actividad reciente" /><Text style={styles.activityCount}>{ACTIVITY.length} eventos</Text></View>
              <View style={styles.activity}>
                {!ACTIVITY.length&&<Text style={styles.alertDetail}>{data?'Sin actividad reciente visible.':'Consulta el resumen para ver la actividad.'}</Text>}
                {ACTIVITY.map((entry) => (
                  <View key={entry.id} style={styles.activityRow}>
                    <View style={[styles.activityAvatar, { backgroundColor: entry.tint }]}>
                      <Text style={[styles.activityInitials, { color: entry.color }]}>{entry.initials}</Text>
                      <View style={[styles.activityStatusIcon, { backgroundColor: entry.color }]}><Ionicons color={appColor('#FFFFFF', 'text')} name={entry.icon} size={9} /></View>
                    </View>
                    <View style={styles.activityInfo}>
                      <View style={styles.eventHeading}><Text style={styles.activityName}>{entry.name}</Text><Text style={styles.activityTime}>{entry.time}</Text></View>
                      <Text style={[styles.activityText, { color: entry.color }]}>{entry.action}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
        </View>
      </View>
    </ScrollView>
  );
}

function AlertRow({ alert }: { alert: DashboardAlert & {color:string;tint:string} }) {
  const [hovered, setHovered] = useState(false);

  return (
    <Link asChild href={alert.href}>
      <Pressable onHoverIn={() => setHovered(true)} onHoverOut={() => setHovered(false)}>
        <View style={[styles.alertRow, { backgroundColor: alert.tint }, hovered && styles.alertRowHovered]}>
          <View style={[styles.alertIcon, { backgroundColor: alert.tint }]}>
            <Text style={[styles.alertNumber, { color: alert.color }]}>{alert.count}</Text>
          </View>
          <View style={styles.alertInfo}>
            <Text style={styles.alertText}>{alert.label}</Text>
            <Text style={styles.alertDetail}>{alert.detail}</Text>
          </View>
          <View style={styles.alertArrow}><Ionicons color={alert.color} name="arrow-forward" size={15} /></View>
        </View>
      </Pressable>
    </Link>
  );
}

function CardHeader({ icon, title }: { icon: keyof typeof Ionicons.glyphMap; title: string }) {
  return (
    <View style={styles.cardHeader}>
      <Ionicons color={appColor('#6D5DFB', 'text')} name={icon} size={16} />
      <Text style={styles.cardTitle}>{title}</Text>
    </View>
  );
}

// Colors follow DESIGN.md: canvas #F8F9FC, surface #FFFFFF, primary #6D5DFB,
// ink #18181B, ink-subtle #71717A, ink-tertiary #A1A1AA, hairline #E4E4E7.
const styles = StyleSheet.create({
  page: { flexGrow: 1, gap: 24, paddingHorizontal: 32, paddingTop: 28, paddingBottom: 28 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 20 },

  greeting: { flexBasis: 440, flexGrow: 1, gap: 10 },
  greetingTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  greetingMeta: { alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  greetingDate: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 14, fontWeight: '500', lineHeight: 20 },
  greetingSubtitle: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 14, lineHeight: 20 },

  body: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 24 },
  mainColumn: { flexBasis: 560, flexGrow: 2.6, flexShrink: 1, minWidth: 0, gap: 24 },
  sideColumn: { flexBasis: 280, flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 16 },

  statsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  statCard: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 16,
    borderWidth: 1,
    flexBasis: 150,
    flexGrow: 1,
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  statTop: { alignItems: 'center', flexDirection: 'row', gap: 8, justifyContent: 'space-between' },
  statBadge: { alignItems: 'center', borderRadius: 9, height: 32, justifyContent: 'center', width: 32 },
  statValue: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 28, fontWeight: '600', letterSpacing: -0.8, lineHeight: 32 },
  statLabel: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 13, fontWeight: '500' },
  statTrend: { alignItems: 'center', flexDirection: 'row', gap: 5 },
  statTrendText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },

  card: {
    backgroundColor: appColor('#FFFFFF', 'surface'),
    borderColor: appColor('#E4E4E7', 'border'),
    borderRadius: 16,
    borderWidth: 1,
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  cardHeader: { alignItems: 'center', flexDirection: 'row', gap: 8 },
  cardTitle: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 14, fontWeight: '600' },

  panelHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  countBadge: { backgroundColor: appColor('#EEECFF', 'surface'), borderRadius: 8, paddingHorizontal: 9, height: 26, alignItems: 'center', justifyContent: 'center' },
  countText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '600', color: appColor('#6D5DFB', 'text') },
  attentionCard: { gap: 12 },
  attentionBar: { flexDirection: 'row', gap: 3, height: 5, overflow: 'hidden', borderRadius: 3 },
  alertNumber: { fontFamily: 'Inter', fontSize: 23, fontWeight: '600', letterSpacing: -0.8 },
  alertIcon: { width: 32, height: 34, alignItems: 'center', justifyContent: 'center' },
  alertArrow: { width: 28, height: 28, borderRadius: 8, backgroundColor: 'rgba(255,255,255,0.75)', alignItems: 'center', justifyContent: 'center' },
  alerts: { gap: 6 },
  alertRow: {
    alignItems: 'center',
    borderRadius: 10,
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  alertRowHovered: { opacity: 0.75 },
  alertInfo: { flex: 1, gap: 2 },
  alertText: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '600', lineHeight: 17 },
  alertDetail: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 11, lineHeight: 16 },

  recentCard: { flexGrow: 1, gap: 10, padding: 14 },
  activityCount: { fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text') },
  activity: { gap: 4 },
  activityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 9, backgroundColor: appColor('#FAFAFD', 'surface'), borderWidth: 1, borderColor: appColor('#F0EFF6', 'border') },
  activityAvatar: { width: 28, height: 28, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  activityInitials: { fontFamily: 'Inter', fontSize: 10, fontWeight: '600' },
  activityStatusIcon: { position: 'absolute', right: -3, bottom: -3, width: 15, height: 15, borderRadius: 8, borderWidth: 2, borderColor: appColor('#FFFFFF', 'border'), alignItems: 'center', justifyContent: 'center' },
  activityInfo: { flex: 1, gap: 1 },
  eventHeading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 6 },
  activityText: { fontFamily: 'Inter', fontSize: 11, lineHeight: 16 },
  activityName: { color: appColor('#18181B', 'text'), fontFamily: 'Inter', fontSize: 12, fontWeight: '600', lineHeight: 17 },
  activityTime: { color: appColor('#71717A', 'text'), fontFamily: 'Inter', fontSize: 10, lineHeight: 16 },
});
