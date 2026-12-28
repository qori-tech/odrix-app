import { appColor } from '@/components/app-colors';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {periodSummary,type DashboardPeriod} from '@/lib/dashboard-model';

const PERIODS = ['Esta semana','Anterior'];
const DAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const colors = { ink: appColor('#18181B', 'text'), muted: appColor('#71717A', 'text'), primary: appColor('#6D5DFB', 'text'), pale: appColor('#EEECFF', 'surface'), border: appColor('#E4E4E7', 'border') };

export function DashboardStatistics({periods}:{periods:DashboardPeriod[]}) {
  const [period, setPeriod] = useState(0);
  const [selected, setSelected] = useState(3);
  const data = periods[period];
  const summary=periodSummary(data);const hours=summary.hours;
  const total=summary.total??0;const percent=summary.percent;const ticks=[summary.axisMax,summary.axisMax*.75,summary.axisMax*.5,summary.axisMax*.25,0];
  const hoursLabel = (value: number) => `${value.toLocaleString('es-ES',{maximumFractionDigits:1})} h`;

  return (
    <View style={s.card}>
      <View style={s.header}>
        <View style={s.heading}>
          <Text style={s.title}>Actividad de la clínica</Text>
          <Text style={s.caption}>{data.start} — {data.end}</Text>
        </View>
        <View style={s.tabs}>
          {PERIODS.map((item, index) => (
            <Pressable key={item} accessibilityRole="button" accessibilityState={{ selected: period === index }}
              onPress={() => setPeriod(index)} style={[s.tab, period === index && s.tabSelected]}>
              <Text style={[s.tabText, period === index && s.tabTextSelected]}>{item}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {hours===null?<Text style={s.caption}>Necesitas acceso a Agenda para consultar la actividad semanal.</Text>:<View style={s.content}>
        <View style={s.chartSection}>
          <View style={s.summary}>
            <View><Text style={s.total}>{hoursLabel(total)}</Text><Text style={s.caption}>de atención programada</Text></View>
            <View style={s.detail}><Text style={s.detailText}>{DAYS[selected]} · {hoursLabel(hours[selected])}</Text></View>
          </View>
          <View style={s.chart}>
            <View style={s.axis}>{ticks.map(value => <Text key={value} style={s.axisText}>{value} h</Text>)}</View>
            <View style={s.plot}>
              <View pointerEvents="none" style={s.grid}>{ticks.map(value => <View key={value} style={s.gridLine} />)}</View>
              <View style={s.bars}>
                {hours.map((hours, index) => (
                  <Pressable key={DAYS[index]} accessibilityRole="button" accessibilityLabel={`${DAYS[index]}: ${hoursLabel(hours)} de atención programada`}
                    accessibilityState={{ selected: selected === index }} onPress={() => setSelected(index)} onHoverIn={() => setSelected(index)}
                    style={s.barTarget}>
                    <View style={[s.bar, { height: Math.max(0, hours / summary.axisMax * 140), backgroundColor: selected === index ? colors.primary : appColor('#DCD7FE', 'surface') }]} />
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
          <View style={s.days}>{DAYS.map((day, index) => <Text key={day} style={[s.day, selected === index && s.daySelected]}>{day}</Text>)}</View>
        </View>

        <View style={s.metrics}>
          <Text style={s.metricTitle}>Resumen semanal</Text>
          <View style={s.metricRow}><Text style={s.caption}>Citas completadas</Text><Text style={s.metricValue}>{data.completed}<Text style={s.caption}> / {data.scheduled}</Text></Text></View>
          <View accessibilityRole="progressbar" accessibilityLabel="Citas completadas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} accessibilityValue={{ min: 0, max: 100, now: percent }} style={s.track}>
            <View style={[s.progress, { width: `${percent}%` }]} />
          </View>
          <Text style={s.caption}>{data.scheduled?`${percent}% de las citas sin cancelar`:'Sin citas registradas'}</Text>
          <View style={s.divider} />
          <View style={s.metricRow}><Text style={s.caption}>Pacientes nuevos</Text><Text style={s.metricValue}>{data.patients??'—'}</Text></View>
          <View style={s.metricRow}><Text style={s.caption}>Promedio diario*</Text><Text style={s.metricValue}>{hoursLabel(summary.average??0)}</Text></View>
          <Text style={s.footnote}>* Semana completa · 7 días · Sin canceladas</Text>
        </View>
      </View>}
    </View>
  );
}

const s = StyleSheet.create({
  card: { flexGrow: 1, backgroundColor: appColor('#FFFFFF', 'surface'), borderColor: colors.border, borderWidth: 1, borderRadius: 16, padding: 20, gap: 24 },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 16 },
  heading: { gap: 5 },
  title: { fontFamily: 'Inter', fontSize: 15, fontWeight: '600', color: colors.ink },
  caption: { fontFamily: 'Inter', fontSize: 12, color: colors.muted, lineHeight: 18 },
  tabs: { flexDirection: 'row', padding: 4, borderRadius: 10, backgroundColor: appColor('#F8F9FC', 'surface') },
  tab: { minHeight: 40, paddingHorizontal: 12, justifyContent: 'center', borderRadius: 8 },
  tabSelected: { backgroundColor: colors.pale },
  tabText: { fontFamily: 'Inter', fontSize: 12, color: colors.muted },
  tabTextSelected: { color: colors.primary, fontWeight: '600' },
  content: { flexGrow: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 28 },
  chartSection: { flexBasis: 280, flexGrow: 2, flexShrink: 1 },
  summary: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 22 },
  total: { fontFamily: 'Inter', fontSize: 30, fontWeight: '600', letterSpacing: -1, color: colors.ink },
  detail: { backgroundColor: colors.pale, paddingVertical: 7, paddingHorizontal: 10, borderRadius: 8 },
  detailText: { color: colors.primary, fontFamily: 'Inter', fontSize: 12, fontWeight: '500' },
  chart: { flexDirection: 'row', height: 140 },
  axis: { width: 32, justifyContent: 'space-between' },
  axisText: { color: colors.muted, fontFamily: 'Inter', fontSize: 10, lineHeight: 12 },
  plot: { flex: 1 },
  grid: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'space-between' },
  gridLine: { height: 1, backgroundColor: appColor('#F0F0F3', 'surface') },
  bars: { flex: 1, flexDirection: 'row' },
  barTarget: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '46%', maxWidth: 26, borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  days: { flexDirection: 'row', marginLeft: 32, marginTop: 10 },
  day: { flex: 1, textAlign: 'center', fontFamily: 'Inter', fontSize: 11, color: colors.muted },
  daySelected: { color: colors.primary, fontWeight: '600' },
  metrics: { flexBasis: 210, flexGrow: 1, flexShrink: 1, gap: 12, padding: 16, borderRadius: 12, backgroundColor: appColor('#F8F9FC', 'surface') },
  metricTitle: { fontFamily: 'Inter', fontSize: 13, color: colors.ink, fontWeight: '600', marginBottom: 2 },
  metricRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  metricValue: { fontFamily: 'Inter', fontSize: 18, fontWeight: '600', color: colors.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: appColor('#E4E1F5', 'surface'), overflow: 'hidden' },
  progress: { height: '100%', backgroundColor: colors.primary, borderRadius: 3 },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 2 },
  footnote: { fontFamily: 'Inter', fontSize: 10, lineHeight: 15, color: colors.muted },
});
