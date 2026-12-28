import { useNativeTheme } from '@/components/native-theme';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import { PersistentPatientDocuments } from './persistent-patient-documents';
import { ClinicPhotoGallery } from './clinic-photo-gallery';
import type { TreatmentPlan } from '@/lib/treatment-model';

export function PatientFilesWorkspace({ patientId, patientName, plans, plansUnavailable, onDocumentsBusy }: { patientId: string; patientName: string; plans: TreatmentPlan[]; plansUnavailable: boolean; onDocumentsBusy: (busy: boolean) => void }) {
  const { themeStyle } = useNativeTheme();
  const [tab, setTab] = useState<'documents' | 'photos'>('photos');
  const [documentsBusy, setDocumentsBusy] = useState(false);
  const busy = documentsBusy;
  const reportDocumentsBusy = useCallback((value: boolean) => { setDocumentsBusy(value); onDocumentsBusy(value); }, [onDocumentsBusy]);
  return <View style={themeStyle(s.section)}>
    <View style={themeStyle(s.tabs)}>{([{ id: 'photos', label: 'Galería de fotos' }, { id: 'documents', label: 'Documentos del paciente' }] as const).map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: tab === item.id, disabled: busy }} disabled={busy} onPress={() => setTab(item.id)} style={themeStyle([s.tab, tab === item.id && s.active])}><Text style={themeStyle([s.text, tab === item.id && s.activeText])}>{item.label}</Text></Pressable>)}</View>
    {/* Keep drafts and upload queues mounted when changing the visible view. */}
    <View style={themeStyle([s.section,tab !== 'documents' && s.hidden])}><Text style={themeStyle(s.text)}>Paciente: {patientName}</Text><PersistentPatientDocuments patientId={patientId} plans={plans} plansUnavailable={plansUnavailable} onBusyChange={reportDocumentsBusy} /></View>
    <View style={themeStyle(tab !== 'photos' && s.hidden)}><ClinicPhotoGallery /></View>
  </View>;
}

const s = StyleSheet.create({
  section: { gap: 18 }, hidden: { display: 'none' },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignSelf: 'flex-start', padding: 4, borderRadius: 10, backgroundColor: appColor('#F4F4F7', 'surface') },
  tab: { minHeight: 40, paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, justifyContent: 'center' }, active: { backgroundColor: appColor('#FFFFFF', 'surface') },
  text: { fontFamily: 'Inter', fontSize: 12, lineHeight: 18, color: appColor('#71717A', 'text') }, activeText: { fontWeight: '600', color: appColor('#6D5DFB', 'text') },
});
