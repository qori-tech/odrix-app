import { PatientSummaryButton } from './patient-summary';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import { useNativeTheme } from './native-theme';
import type { BoardPatient } from './patient-board';
import type { ClinicalTab } from './patient-clinical-sections';

type Props = {
  patients:BoardPatient[];
  stageStyles:Record<BoardPatient['status'],{label:string;color:string;tint:string}>;
  canClinical:boolean;
  savingIds:string[];
  onOpen:(patient:BoardPatient,tab:ClinicalTab)=>void;
};

export function PatientList({patients,stageStyles,canClinical,savingIds,onOpen}:Props) {
  const {themeStyle,themeColor}=useNativeTheme();
  const [ascending,setAscending]=useState(true);
  const ordered=[...patients].sort((a,b)=>(ascending?1:-1)*a.name.localeCompare(b.name,'es',{sensitivity:'base'}));
  if(!patients.length)return <View style={themeStyle(s.empty)}><Ionicons name="people-outline" size={26} color={themeColor(appColor('#92929F','text'))}/><Text style={themeStyle(s.text)}>No hay pacientes en esta vista.</Text><Text style={themeStyle(s.muted)}>Prueba otra búsqueda o cambia el filtro.</Text></View>;
  return <View style={themeStyle(s.frame)}><ScrollView horizontal style={s.scroll} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View role="table" accessibilityLabel="Lista de pacientes" style={s.table}>
      <View role="row" style={themeStyle([s.row,s.header])}>
        <View role="columnheader" style={s.identity}><Pressable accessibilityRole="button" accessibilityLabel={`Ordenar pacientes de ${ascending?'Z a A':'A a Z'}`} onPress={()=>setAscending(value=>!value)} style={s.sort}><Text style={themeStyle(s.headerText)}>Paciente</Text><Ionicons name={ascending?'arrow-up':'arrow-down'} size={13} color={themeColor(appColor('#71717A','text'))}/></Pressable></View>
        <Text role="columnheader" style={themeStyle([s.contact,s.headerText])}>Contacto</Text>
        <Text role="columnheader" style={themeStyle([s.document,s.headerText])}>CI / documento</Text>
        <Text role="columnheader" style={themeStyle([s.visit,s.headerText])}>Próxima cita</Text>
        <Text role="columnheader" style={themeStyle([s.stage,s.headerText])}>Estado</Text>
        <Text role="columnheader" style={themeStyle([s.actions,s.headerText])}>Acciones</Text>
      </View>
      {ordered.map(patient=>{
        const status=stageStyles[patient.status],busy=savingIds.includes(patient.id??'');
        return <View key={patient.id??patient.requestKey??patient.name} role="row" style={themeStyle([s.row,s.patientRow,busy&&s.busy])}>
          <View role="cell" style={s.identity}><Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${patient.name}`} disabled={busy} onPress={()=>onOpen(patient,'ficha')} style={s.person}><View style={themeStyle(s.avatar)}><Text style={themeStyle(s.initials)}>{patient.initials}</Text></View><View style={s.personText}><Text style={themeStyle(s.name)}>{patient.name}</Text><Text style={themeStyle(s.muted)}>{patient.dentist||'Sin profesional asignado'}</Text></View></Pressable></View>
          <View role="cell" style={s.contact}><Text selectable style={themeStyle(s.text)}>{patient.profile?.phone||'Sin teléfono'}</Text>{!!patient.profile?.email&&<Text selectable style={themeStyle(s.muted)}>{patient.profile.email}</Text>}</View>
          <View role="cell" style={s.document}><Text selectable style={themeStyle(s.text)}>{patient.profile?.document||'Sin registrar'}</Text></View>
          <View role="cell" style={s.visit}><Text style={themeStyle(s.text)}>{patient.nextVisit==='—'?'Sin próxima cita':patient.nextVisit}</Text></View>
          <View role="cell" style={s.stage}><View style={themeStyle([s.badge,{backgroundColor:status.tint}])}><View style={[s.dot,{backgroundColor:themeColor(status.color)}]}/><Text style={themeStyle([s.badgeText,{color:status.color}])}>{status.label}</Text></View></View>
          <View role="cell" style={s.actions}>{canClinical && <PatientSummaryButton patient={patient} disabled={busy} />}<Pressable accessibilityRole="button" accessibilityLabel={`Ver ficha de ${patient.name}`} disabled={busy} onPress={()=>onOpen(patient,'ficha')} style={s.action}><Text style={themeStyle(s.actionText)}>Ver ficha</Text><Ionicons name="chevron-forward" size={14} color={themeColor(appColor('#6D5DFB','text'))}/></Pressable>{canClinical&&<Pressable accessibilityRole="button" accessibilityLabel={`Ver historial de ${patient.name}`} disabled={busy} onPress={()=>onOpen(patient,'evolucion')} style={s.history}><Ionicons name="time-outline" size={18} color={themeColor(appColor('#6D5DFB','text'))}/></Pressable>}</View>
        </View>;
      })}
    </View>
  </ScrollView></View>;
}

const s=StyleSheet.create({
  frame:{borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:14,overflow:'hidden',backgroundColor:appColor('#FFFFFF','surface')},scroll:{flexGrow:0},content:{flexGrow:1},table:{flex:1,minWidth:1135},row:{flexDirection:'row',alignItems:'center',gap:18,paddingHorizontal:20},header:{minHeight:48,backgroundColor:appColor('#F8F9FC','surface')},patientRow:{minHeight:84,paddingVertical:12,borderTopWidth:1,borderTopColor:appColor('#EDEDF2','border')},
  identity:{flex:1.5,minWidth:220},contact:{flex:1.1,minWidth:180,gap:4},document:{width:140},visit:{flex:1,minWidth:140},stage:{width:145},actions:{width:180,flexDirection:'row',alignItems:'center',gap:4},person:{flexDirection:'row',alignItems:'center',gap:10,minHeight:44},personText:{flex:1,gap:5},avatar:{width:36,height:36,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:appColor('#EEECFF','surface')},initials:{fontFamily:'Inter',fontSize:11,fontWeight:'600',color:appColor('#6D5DFB','text')},name:{fontFamily:'Inter',fontSize:13,fontWeight:'600',color:appColor('#18181B','text')},text:{fontFamily:'Inter',fontSize:12,lineHeight:18,color:appColor('#52525B','text')},muted:{fontFamily:'Inter',fontSize:11,lineHeight:17,color:appColor('#71717A','text')},headerText:{fontFamily:'Inter',fontSize:11,fontWeight:'500',color:appColor('#71717A','text')},sort:{minHeight:44,flexDirection:'row',alignItems:'center',gap:6},badge:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:5,paddingHorizontal:8,paddingVertical:6,borderRadius:8},badgeText:{fontFamily:'Inter',fontSize:10,fontWeight:'500'},dot:{width:5,height:5,borderRadius:3},action:{minHeight:44,flexDirection:'row',alignItems:'center',gap:4},actionText:{fontFamily:'Inter',fontSize:11,fontWeight:'500',color:appColor('#6D5DFB','text')},history:{width:36,height:44,alignItems:'center',justifyContent:'center'},busy:{opacity:.55},empty:{alignItems:'center',gap:10,padding:36,borderRadius:14,borderWidth:1,borderColor:appColor('#E4E4E7','border'),backgroundColor:appColor('#FFFFFF','surface')},
});
