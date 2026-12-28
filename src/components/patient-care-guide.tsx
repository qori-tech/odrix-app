import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import type { TreatmentPlan } from '@/lib/treatment-model';
import { recommendedCareStep } from '@/lib/patient-care-flow';

export function PatientCareGuide({ reviewed, historyReady, plans, plansReady, sessionsReady, sessionCount, disabled, canSchedule, onHistory, onTreatment, onSession, onAppointment }: {
  reviewed: boolean; historyReady: boolean; plans: TreatmentPlan[]; plansReady: boolean; sessionsReady: boolean; sessionCount: number; disabled: boolean; canSchedule: boolean;
  onHistory: () => void; onTreatment: () => void; onSession: () => void; onAppointment: () => void;
}) {
  const { themeStyle, themeColor } = useNativeTheme();
  const ready = historyReady && plansReady;
  const step = recommendedCareStep(reviewed, plans);
  const actions = { antecedentes: onHistory, tratamientos: onTreatment, evolucion: onSession };
  const label = { antecedentes: 'Revisar antecedentes', tratamientos: plans.length ? 'Revisar tratamientos' : 'Crear plan de tratamiento', evolucion: 'Registrar sesión' }[step];
  const items = [
    { label: 'Antecedentes', detail: !historyReady ? 'Consulta pendiente' : reviewed ? 'Revisados' : 'Por revisar', action: onHistory, blocked: disabled },
    { label: 'Tratamiento', detail: !plansReady ? 'Consulta pendiente' : plans.length ? `${plans.length} ${plans.length === 1 ? 'plan registrado' : 'planes registrados'}` : 'Sin plan creado', action: onTreatment, blocked: disabled || !plansReady },
    { label: 'Sesión y evolución', detail: sessionsReady ? `${sessionCount} ${sessionCount === 1 ? 'sesión registrada' : 'sesiones registradas'}` : 'Consulta pendiente', action: onSession, blocked: disabled || !plansReady || !sessionsReady },
  ];
  return <View style={themeStyle(s.card)}>
    <View style={themeStyle(s.heading)}><View style={themeStyle({ flex: 1, gap: 5 })}><Text style={themeStyle(s.title)}>Continúa la atención</Text><Text style={themeStyle(s.note)}>Datos y antecedentes → tratamiento → sesiones y controles.</Text></View><Ionicons name="trail-sign-outline" size={20} color={themeColor(appColor('#6D5DFB', 'text'))} /></View>
    <View style={themeStyle(s.steps)}>{items.map((item, index) => <Pressable key={item.label} accessibilityRole="button" accessibilityLabel={`${item.label}: ${item.detail}`} disabled={item.blocked} onPress={item.action} style={themeStyle(({ hovered }) => [s.step, hovered && s.hovered, item.blocked && { opacity: .6 }])}>
      <View style={themeStyle(s.number)}><Text style={themeStyle(s.numberText)}>{index + 1}</Text></View><View style={themeStyle({ flex: 1, gap: 4 })}><Text style={themeStyle(s.stepTitle)}>{item.label}</Text><Text style={themeStyle(s.note)}>{item.detail}</Text></View><Ionicons name="chevron-forward" size={13} color={themeColor(appColor('#92929F', 'text'))} />
    </Pressable>)}</View>
    <View style={themeStyle(s.actions)}><Pressable accessibilityRole="button" disabled={disabled || !ready || (step === 'evolucion' && !sessionsReady)} onPress={actions[step]} style={themeStyle([s.primary, (disabled || !ready || (step === 'evolucion' && !sessionsReady)) && { opacity: .5 }])}><Text style={themeStyle(s.primaryText)}>{ready ? label : 'Carga las consultas para continuar'}</Text><Ionicons name="arrow-forward" size={15} color={themeColor("#FFFFFF")} /></Pressable>{canSchedule && <Pressable accessibilityRole="button" disabled={disabled} onPress={onAppointment} style={themeStyle(s.secondary)}><Ionicons name="calendar-outline" size={15} color={themeColor(appColor('#6D5DFB', 'text'))} /><Text style={themeStyle(s.link)}>Programar control</Text></Pressable>}</View>
  </View>;
}
const s = StyleSheet.create({
  card: { padding: 18, gap: 16, borderWidth: 1, borderColor: appColor('#DED9FC', 'border'), borderRadius: 12, backgroundColor: appColor('#FAFAFC', 'surface') }, heading: { flexDirection: 'row', alignItems: 'center', gap: 12 }, title: { fontFamily: 'Inter', fontSize: 15, fontWeight: '600', color: appColor('#18181B', 'text') }, note: { fontFamily: 'Inter', fontSize: 11, lineHeight: 17, color: appColor('#71717A', 'text') },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, step: { flexBasis: 180, flexGrow: 1, minWidth: 0, padding: 10, gap: 8, flexDirection: 'row', alignItems: 'center', borderRadius: 9, backgroundColor: appColor('#FFFFFF', 'surface') }, hovered: { backgroundColor: appColor('#EEECFF', 'surface') }, number: { width: 24, height: 24, borderRadius: 7, alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#EEECFF', 'surface') }, numberText: { fontFamily: 'Inter', fontSize: 11, fontWeight: '600', color: appColor('#6D5DFB', 'text') }, stepTitle: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#18181B', 'text') },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, primary: { minHeight: 40, borderRadius: 9, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: appColor('#6D5DFB', 'surface') }, primaryText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '600', color: '#FFFFFF' }, secondary: { minHeight: 40, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 7 }, link: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#6D5DFB', 'text') },
});
