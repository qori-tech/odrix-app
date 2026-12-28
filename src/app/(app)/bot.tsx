import { appColor } from '@/components/app-colors';
import Ionicons from '@expo/vector-icons/Ionicons';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PageHeader } from '@/components/dashboard-header';

export default function BotScreen() {
  return <ScrollView style={{ flex: 1 }} contentContainerStyle={s.page}>
    <PageHeader title="Bot" />
    <View style={s.empty}>
      <View style={s.icon}><Ionicons name="chatbubbles-outline" size={32} color={appColor('#6D5DFB', 'text')} /></View>
      <Text style={s.title}>Bot sin configurar</Text>
      <Text style={s.caption}>Aquí configuraremos el asistente de tu clínica.</Text>
    </View>
  </ScrollView>;
}
const s = StyleSheet.create({
  page: { flexGrow: 1, gap: 24, paddingHorizontal: 32, paddingVertical: 28 },
  empty: { minHeight: 300, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), backgroundColor: appColor('#FFFFFF', 'surface'), borderRadius: 16 },
  icon: { width: 68, height: 68, borderRadius: 22, backgroundColor: appColor('#EEECFF', 'surface'), alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: 'Inter', fontSize: 20, fontWeight: '600', letterSpacing: -0.4, color: appColor('#18181B', 'text') },
  caption: { fontFamily: 'Inter', fontSize: 12, lineHeight: 19, color: appColor('#71717A', 'text'), textAlign: 'center' },
});
