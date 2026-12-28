import { appColor } from '@/components/app-colors';
import { useNativeTheme } from './native-theme';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { normalizeServiceName, serviceMoney, type ClinicService } from './service-model';

export function AppointmentServicePicker({ services, selectedId, onSelect }: { services: ClinicService[]; selectedId?: string; onSelect: (service?: ClinicService) => void }) {
  const {themeStyle,themeColor}=useNativeTheme();
  const [query, setQuery] = useState('');
  const active = services.filter(service => service.active);
  const results = active.filter(service => normalizeServiceName(service.name).includes(normalizeServiceName(query)));
  return <View style={{ gap: 10 }}>
    <View style={s.heading}><Text style={themeStyle(s.title)}>Servicio</Text>{active.length>0||selectedId?<Pressable accessibilityRole="button" accessibilityState={{ selected: !selectedId }} onPress={() => onSelect()} style={themeStyle([s.custom, !selectedId && s.selected])}><Text style={themeStyle(s.customText)}>Atención personalizada</Text></Pressable>:<View style={themeStyle(s.customStatus)}><Ionicons name="create-outline" size={14} color={themeColor(appColor('#6D5DFB','text'))}/><Text style={themeStyle(s.customText)}>Atención personalizada</Text></View>}</View>
    {active.length > 0 ? <>
      <View style={themeStyle(s.search)}><Ionicons name="search-outline" size={16} color={themeColor(appColor('#92929F', 'text'))} /><TextInput accessibilityLabel="Buscar servicio para la cita" placeholder="Buscar en el catálogo…" placeholderTextColor={themeColor(appColor('#A1A1AA', 'text'))} value={query} onChangeText={setQuery} style={themeStyle(s.input)} /></View>
      <ScrollView nestedScrollEnabled style={{ maxHeight: 172, flexGrow: 0 }} contentContainerStyle={{ gap: 7 }} keyboardShouldPersistTaps="handled">
        {results.map(service => <Pressable key={service.id} accessibilityRole="button" accessibilityLabel={`Seleccionar servicio ${service.name}`} accessibilityState={{ selected: service.id === selectedId }} onPress={() => onSelect(service)} style={themeStyle(({ hovered }) => [s.option, hovered && { backgroundColor: appColor('#F8F7FF', 'surface') }, service.id === selectedId && s.selected])}><View style={{ flex: 1, gap: 4 }}><Text style={themeStyle(s.name)}>{service.name}</Text><Text style={themeStyle(s.meta)}>{service.duration} min · {serviceMoney(service.priceCents, service.currency)}</Text></View><Ionicons name={service.id === selectedId ? 'checkmark-circle' : 'add-circle-outline'} size={19} color={themeColor(appColor('#6D5DFB', 'text'))} /></Pressable>)}
        {results.length === 0 && <Text style={themeStyle(s.meta)}>No hay servicios que coincidan con la búsqueda.</Text>}
      </ScrollView>
    </> : <Text style={themeStyle(s.meta)}>Describe la atención en el campo de abajo.</Text>}
    {selectedId && !services.find(service => service.id === selectedId)?.active && <Text style={themeStyle(s.meta)}>Servicio inactivo. Se conservan los datos de esta cita.</Text>}
  </View>;
}
const s = StyleSheet.create({
  title:{fontFamily:'Inter',fontSize:13,fontWeight:'600',color:appColor('#18181B','text')},customStatus:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:9,paddingVertical:6,borderRadius:7,backgroundColor:appColor('#F3F0FF','surface')},
  heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') }, custom: { minHeight: 44, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 8, paddingHorizontal: 10, justifyContent: 'center' }, customText: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text') }, selected: { borderColor: appColor('#BDB5FF', 'border'), backgroundColor: appColor('#F3F0FF', 'surface') }, search: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 8 }, input: { flex: 1, minWidth: 0, height: 38, fontFamily: 'Inter', fontSize: 12, outlineWidth: 0, color: appColor('#18181B', 'text') }, option: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 58, padding: 10, borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 9 }, name: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#18181B', 'text') }, meta: { fontFamily: 'Inter', fontSize: 11, lineHeight: 18, color: appColor('#71717A', 'text') },
});
