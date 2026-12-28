import { useNativeTheme } from '@/components/native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import type { ClinicalTab } from './patient-clinical-sections';

type Section = { label: string; hint: string; icon: keyof typeof Ionicons.glyphMap };
const sections: Record<ClinicalTab, Section> = {
  ficha: { label: 'Datos generales', hint: 'Datos personales, contacto y resumen de atención.', icon: 'person-outline' },
  antecedentes: { label: 'Antecedentes médicos', hint: 'Alergias, enfermedades y antecedentes del paciente.', icon: 'heart-outline' },
  odontograma: { label: 'Odontograma', hint: 'Estado y hallazgos de cada pieza dental.', icon: 'grid-outline' },
  tratamientos: { label: 'Tratamientos', hint: 'Planes de atención y procedimientos previstos.', icon: 'medkit-outline' },
  evolucion: { label: 'Sesiones y evolución', hint: 'Atenciones realizadas, fotografías y avance del tratamiento.', icon: 'pulse-outline' },
  recordatorios: { label: 'Recordatorios', hint: 'Seguimientos y tareas pendientes de este paciente.', icon: 'notifications-outline' },
  documentos: { label: 'Galería de fotos', hint: 'Fotos de todos los pacientes de tu clínica, por paciente y tratamiento.', icon: 'images-outline' },
  consentimientos: { label: 'Consentimientos', hint: 'Autorizaciones y documentos de consentimiento.', icon: 'document-text-outline' },
  presupuestos: { label: 'Presupuestos y pagos', hint: 'Costos de tratamientos, abonos y saldo pendiente.', icon: 'wallet-outline' },
};
const groups: { label: string; tabs: ClinicalTab[] }[] = [
  { label: 'Paciente', tabs: ['ficha', 'antecedentes'] },
  { label: 'Atención clínica', tabs: ['tratamientos', 'evolucion', 'recordatorios'] },
  { label: 'Documentos y pagos', tabs: ['documentos', 'consentimientos', 'presupuestos'] },
];

export function PatientRecordNavigation({ section, onChange, compact, disabled, canClinical, canFinance }: { section: ClinicalTab; onChange: (tab: ClinicalTab) => void; compact: boolean; disabled: boolean; canClinical: boolean; canFinance: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const [expanded, setExpanded] = useState(false);
  const allowed = (tab: ClinicalTab) => tab === 'ficha' || (tab === 'presupuestos' ? canFinance : canClinical);
  const current = sections[section];
  const currentGroup = groups.find(group => group.tabs.includes(section))!;
  return <View style={themeStyle([s.navigation, compact && s.navigationCompact])}>
    {compact && <Pressable accessibilityRole="button" accessibilityLabel={`Cambiar sección: ${current.label}`} aria-expanded={expanded} accessibilityState={{ expanded, disabled }} disabled={disabled} onPress={() => setExpanded(value => !value)} style={themeStyle(s.switcher)}>
      <View style={themeStyle(s.currentIcon)}><Ionicons name={current.icon} size={18} color={themeColor(appColor('#6D5DFB', 'text'))} /></View>
      <View style={themeStyle({ flex: 1, gap: 2 })}><Text style={themeStyle(s.switchLabel)}>{currentGroup.label.toLocaleUpperCase('es')}</Text><Text style={themeStyle(s.currentText)}>{current.label}</Text></View>
      <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={17} color={themeColor(appColor('#6D5DFB', 'text'))} />
    </Pressable>}
    {(!compact || expanded) && <ScrollView accessibilityLabel="Secciones de la ficha del paciente" style={themeStyle(compact && s.compactList)} contentContainerStyle={themeStyle(s.list)}>
      {groups.map(group => {
        const tabs = group.tabs.filter(allowed);
        if (!tabs.length) return null;
        return <View key={group.label} style={themeStyle(s.group)}>
          <Text style={themeStyle(s.groupLabel)}>{group.label}</Text>
          {tabs.map(tab => {
            const item = sections[tab];const selected = section === tab;
            return <Pressable key={tab} accessibilityRole="button" accessibilityLabel={item.label} accessibilityHint={selected ? 'Sección actual' : item.hint} accessibilityState={{ selected, disabled }} {...(Platform.OS === 'web' ? { 'aria-current': selected ? 'location' as const : undefined } : {})} disabled={disabled} onPress={() => { onChange(tab);setExpanded(false); }} style={themeStyle(({ hovered, pressed }) => [s.item, (hovered || pressed) && s.hovered, selected && s.selected])}>
              <View style={themeStyle([s.marker, selected && s.markerSelected])} />
              <Ionicons name={item.icon} size={17} color={themeColor(appColor(selected ? '#6D5DFB' : '#71717A', 'text'))} />
              <Text style={themeStyle([s.itemLabel, selected && s.selectedText])}>{item.label}</Text>
              {selected && <Ionicons name="chevron-forward" size={14} color={themeColor(appColor('#6D5DFB', 'text'))} />}
            </Pressable>;
          })}
        </View>;
      })}
    </ScrollView>}
  </View>;
}

export function PatientSectionContext({ section, compact }: { section: ClinicalTab; compact: boolean }) {
  const { themeStyle, themeColor } = useNativeTheme();
  const item = sections[section];
  const group = groups.find(entry => entry.tabs.includes(section))!;
  return <View style={themeStyle(s.context)} accessibilityLiveRegion="polite">
    {!compact && <View style={themeStyle(s.breadcrumb)}><Text style={themeStyle(s.contextGroup)}>{group.label}</Text><Ionicons name="chevron-forward" size={11} color={themeColor(appColor('#92929F', 'text'))} /><Text style={themeStyle(s.contextTitle)}>{item.label}</Text></View>}
    <Text style={themeStyle(s.hint)}>{item.hint}</Text>
  </View>;
}

const s = StyleSheet.create({
  navigation: { width: 236, minHeight: 0, flexShrink: 0, borderRightWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FAFAFC', 'surface') },
  navigationCompact: { width: '100%', borderRightWidth: 0, borderBottomWidth: 1 },
  list: { padding: 12, gap: 20 }, group: { gap: 4 },
  groupLabel: { fontFamily: 'Inter', fontSize: 10, fontWeight: '600', letterSpacing: .6, color: appColor('#71717A', 'text'), marginHorizontal: 12, marginBottom: 5, marginTop: 5 },
  item: { position: 'relative', minHeight: 44, borderRadius: 9, flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 12, gap: 10 },
  itemLabel: { flex: 1, fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#52525B', 'text') },
  marker: { position: 'absolute', left: 0, width: 3, height: 22, borderRadius: 3, backgroundColor: 'transparent' },
  markerSelected: { backgroundColor: appColor('#6D5DFB', 'surface') }, selected: { backgroundColor: appColor('#EEECFF', 'surface') }, selectedText: { color: appColor('#6D5DFB', 'text'), fontWeight: '600' }, hovered: { backgroundColor: appColor('#F0EFF5', 'surface') },
  compactList: { maxHeight: 250 },
  switcher: { minHeight: 64, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  currentIcon: { width: 34, height: 34, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: appColor('#EEECFF', 'surface') },
  switchLabel: { fontFamily: 'Inter', fontSize: 9, letterSpacing: .7, color: appColor('#71717A', 'text'), fontWeight: '600' }, currentText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '600', color: appColor('#18181B', 'text') },
  context: { paddingHorizontal: 20, paddingVertical: 14, gap: 5, borderBottomWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FFFFFF', 'surface') },
  breadcrumb: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 7 }, contextGroup: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') }, contextTitle: { fontFamily: 'Inter', fontSize: 12, fontWeight: '600', color: appColor('#6D5DFB', 'text') }, hint: { fontFamily: 'Inter', fontSize: 11, lineHeight: 17, color: appColor('#71717A', 'text') },
});
