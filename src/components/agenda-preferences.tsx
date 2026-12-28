import { appColor } from '@/components/app-colors';
import { withMobileStyles } from '@/components/mobile-style-adapter';
import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { minutesOf, validTime, type ClinicSettings } from './clinic-settings';

export function AgendaPreferences({ draft, onChange, onEditHours }: { draft: ClinicSettings; onChange: (patch: Partial<ClinicSettings>) => void; onEditHours: () => void }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const openDays = draft.schedule.filter(day => day.open && validTime(day.from) && validTime(day.to, true) && minutesOf(day.to) > minutesOf(day.from));
  const first = openDays.length ? Math.min(...openDays.map(day => minutesOf(day.from))) : 0;
  const last = openDays.length ? Math.max(...openDays.map(day => minutesOf(day.to))) : 1440;
  const span = Math.max(1, last - first);
  const weeklyHours = openDays.reduce((sum, day) => sum + Math.max(0, minutesOf(day.to) - minutesOf(day.from)), 0) / 60;
  const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  return <View style={themeStyle(s.grid)}>
    <View style={themeStyle(s.card)}>
      <View style={themeStyle(s.heading)}><View style={themeStyle(s.headingIcon)}><Ionicons name="options-outline" size={20} color={themeColor(appColor('#6D5DFB', 'text'))} /></View><Text style={themeStyle(s.title)}>Preferencias de citas</Text></View>
      <View style={themeStyle(s.controlGroup)}>
        <Text style={themeStyle(s.label)}>Duración predeterminada</Text>
        <View style={themeStyle(s.durationRow)}>{[15, 30, 45, 60].map(duration => {
          const selected = draft.duration === duration;
          return <Pressable key={duration} accessibilityRole="button" accessibilityLabel={`Duración ${duration} minutos`} accessibilityState={{ selected }} onPress={() => onChange({ duration })} style={themeStyle(({ hovered }) => [s.duration, hovered && s.durationHover, selected && s.durationActive])}>
            {selected && <Ionicons name="checkmark-circle" size={14} color={themeColor(appColor('#6D5DFB', 'text'))} style={themeStyle(s.check)} />}
            <Text style={themeStyle([s.durationNumber, selected && s.accent])}>{duration}</Text><Text style={themeStyle([s.unit, selected && s.accent])}>min</Text>
          </Pressable>;
        })}</View>
      </View>
      <View style={themeStyle(s.controlGroup)}>
        <Text style={themeStyle(s.label)}>Preparación entre citas</Text>
        <View style={themeStyle(s.bufferRow)}>{[0, 5, 10, 15].map(buffer => <Pressable key={buffer} accessibilityRole="button" accessibilityLabel={`Margen ${buffer} minutos`} accessibilityState={{ selected: draft.buffer === buffer }} onPress={() => onChange({ buffer })} style={themeStyle(({ hovered }) => [s.buffer, hovered && { backgroundColor: appColor('#EDEBF7', 'surface') }, draft.buffer === buffer && s.bufferActive])}><Text style={themeStyle([s.bufferText, draft.buffer === buffer && s.accent])}>{buffer ? `${buffer} min` : 'Sin margen'}</Text></Pressable>)}</View>
      </View>
      <View style={themeStyle(s.preview)}>
        <View style={themeStyle(s.previewHeading)}><Text style={themeStyle(s.label)}>Vista previa</Text><Text style={themeStyle(s.total)}>{draft.duration + draft.buffer} min</Text></View>
        <View accessibilityLabel={`${draft.duration} minutos de atención y ${draft.buffer} minutos entre citas del mismo profesional`} style={themeStyle(s.previewTrack)}><View style={themeStyle([s.appointmentBlock, { flex: draft.duration }])}><Ionicons name="calendar-outline" size={15} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(s.blockText)}>{draft.duration} min</Text></View>{draft.buffer > 0 && <View style={themeStyle([s.bufferBlock, { flex: draft.buffer }])}><Text style={themeStyle(s.bufferMinutes)}>{draft.buffer}</Text></View>}</View>
        <View style={themeStyle(s.legend)}><View style={themeStyle(s.legendItem)}><View style={themeStyle([s.dot, { backgroundColor: appColor('#6D5DFB', 'surface') }])} /><Text style={themeStyle(s.caption)}>Atención</Text></View><View style={themeStyle(s.legendItem)}><View style={themeStyle([s.dot, { backgroundColor: appColor('#C7C3DD', 'surface') }])} /><Text style={themeStyle(s.caption)}>Preparación · mismo profesional</Text></View></View>
      </View>
    </View>
    <View style={themeStyle(s.card)}>
      <View style={themeStyle(s.weeklyHeader)}><View style={themeStyle(s.heading)}><View style={themeStyle(s.headingIcon)}><Ionicons name="calendar-outline" size={20} color={themeColor(appColor('#6D5DFB', 'text'))} /></View><View style={themeStyle({ gap: 4 })}><Text style={themeStyle(s.title)}>Horario semanal</Text><Text style={themeStyle(s.caption)}>{openDays.length} días · {weeklyHours.toLocaleString('es-ES', { maximumFractionDigits: 1 })} h/sem</Text></View></View><Pressable accessibilityRole="button" accessibilityLabel="Editar horarios en Clínica" onPress={onEditHours} style={themeStyle(({ hovered }) => [s.edit, hovered && { backgroundColor: appColor('#EEECFF', 'surface') }])}><Ionicons name="create-outline" size={15} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(s.editText)}>Editar</Text></Pressable></View>
      <View style={themeStyle(s.schedule)}>
        <View style={themeStyle(s.axis)}><Text style={themeStyle(s.caption)}>{clock(first)}</Text><Text style={themeStyle(s.caption)}>{clock(last)}</Text></View>
        {draft.schedule.map(day => <View key={day.day} accessibilityLabel={`${day.day}: ${day.open ? `${day.from} a ${day.to}` : 'Cerrado'}`} style={themeStyle([s.day, !day.open && s.dayClosed])}>
          <Text style={themeStyle([s.dayName, !day.open && s.closedText])}>{day.day.slice(0, 3)}</Text>
          <View style={themeStyle(s.dayTrack)}>{openDays.includes(day) && <View style={themeStyle([s.dayFill, { left: `${Math.max(0, (minutesOf(day.from) - first) / span * 100)}%`, width: `${Math.min(100, Math.max(0, minutesOf(day.to) - minutesOf(day.from)) / span * 100)}%` }])} />}</View>
          <Text style={themeStyle([s.dayTime, !day.open && s.closedText])}>{day.open ? `${day.from} – ${day.to}` : 'Cerrado'}</Text>
        </View>)}
      </View>
    </View>
  </View>;
}
const baseStyles = StyleSheet.create({
  grid: { width: '100%', maxWidth: 1440, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: 24 },
  card: { flexBasis: 450, flexGrow: 1, flexShrink: 1, minWidth: 0, padding: 24, gap: 26, backgroundColor: appColor('#FFFFFF', 'surface'), borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 }, headingIcon: { width: 36, height: 36, borderRadius: 11, backgroundColor: appColor('#F1EEFF', 'surface'), justifyContent: 'center', alignItems: 'center' }, title: { fontFamily: 'Inter', fontSize: 15, fontWeight: '600', color: appColor('#18181B', 'text') }, label: { fontFamily: 'Inter', fontSize: 12, color: appColor('#71717A', 'text') }, caption: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F', 'text'), lineHeight: 16 }, accent: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' }, controlGroup: { gap: 12 },
  durationRow: { flexDirection: 'row', gap: 10 }, duration: { flex: 1, minHeight: 80, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 12, alignItems: 'center', justifyContent: 'center', gap: 3 }, durationHover: { backgroundColor: appColor('#F8F7FE', 'surface'), borderColor: appColor('#CFC9F7', 'border') }, durationActive: { backgroundColor: appColor('#F5F3FF', 'surface'), borderColor: appColor('#9E93FC', 'border') }, check: { position: 'absolute', top: 7, right: 7 }, durationNumber: { fontFamily: 'Inter', fontSize: 24, fontWeight: '600', letterSpacing: -0.7, color: appColor('#52525B', 'text') }, unit: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F', 'text') },
  bufferRow: { flexDirection: 'row', borderRadius: 10, padding: 4, gap: 4, backgroundColor: appColor('#F3F2F7', 'surface') }, buffer: { flex: 1, minHeight: 36, borderRadius: 7, justifyContent: 'center', alignItems: 'center' }, bufferActive: { backgroundColor: appColor('#FFFFFF', 'surface'), boxShadow: '0 1px 4px rgba(24,24,27,0.06)' }, bufferText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') },
  preview: { marginTop: 'auto', borderTopWidth: 1, borderTopColor: appColor('#F0F0F3', 'border'), paddingTop: 18, gap: 12 }, previewHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, total: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', color: appColor('#52525B', 'text') }, previewTrack: { flexDirection: 'row', height: 38, borderRadius: 8, overflow: 'hidden', gap: 4 }, appointmentBlock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: appColor('#EEECFF', 'surface'), borderRadius: 7 }, blockText: { fontFamily: 'Inter', fontSize: 11, fontWeight: '500', color: appColor('#6D5DFB', 'text') }, bufferBlock: { alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#F0EFF5', 'surface'), borderWidth: 1, borderStyle: 'dashed', borderColor: appColor('#D7D3E5', 'border'), borderRadius: 7 }, bufferMinutes: { fontFamily: 'Inter', fontSize: 10, color: appColor('#92929F', 'text') }, legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 }, legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 }, dot: { height: 5, width: 5, borderRadius: 3 },
  weeklyHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, edit: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 34, paddingHorizontal: 10, borderRadius: 8 }, editText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), fontWeight: '500' }, schedule: { gap: 7 }, axis: { flexDirection: 'row', justifyContent: 'space-between', paddingLeft: 52, paddingRight: 120, marginBottom: 3 }, day: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 36, paddingHorizontal: 10, borderRadius: 8 }, dayClosed: { backgroundColor: appColor('#FAFAFC', 'surface') }, dayName: { width: 30, fontFamily: 'Inter', fontSize: 11, fontWeight: '500', color: appColor('#52525B', 'text') }, dayTrack: { flex: 1, height: 10, backgroundColor: appColor('#F2F0F8', 'surface'), borderRadius: 4, overflow: 'hidden' }, dayFill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 4, backgroundColor: appColor('#A99FF8', 'surface') }, dayTime: { width: 100, textAlign: 'right', fontFamily: 'Inter', fontSize: 10, color: appColor('#71717A', 'text') }, closedText: { color: appColor('#A1A1AA', 'text') },
});

const s = withMobileStyles(baseStyles, {
  grid: { flexDirection: 'column', flexWrap: 'nowrap', gap: 14 }, card: { flexBasis: 'auto', flexGrow: 0, minWidth: 0, width: '100%', padding: 16, borderColor: '#ECECF1', borderRadius: 16, gap: 16 }, title: { fontSize: 15 }, caption: { fontSize: 11, lineHeight: 17 }, label: { fontSize: 11 }, durationRow: { flexWrap: 'wrap', gap: 8 }, duration: { flexBasis: '44%', minWidth: 0, flexGrow: 1, minHeight: 72, borderRadius: 14 }, durationNumber: { fontSize: 20 }, bufferRow: { flexWrap: 'wrap', gap: 7 }, buffer: { minHeight: 44, borderRadius: 12 }, bufferText: { fontSize: 11 }, preview: { padding: 12, borderRadius: 14 }, edit: { minHeight: 44 },
});
