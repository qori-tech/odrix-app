import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { COUNTRIES } from '@/lib/clinic-onboarding-model';
import { CALLING_CODES, internationalPhone, readPhoneInput } from '@/lib/phone-country';
import { appColor } from './app-colors';

export function OnboardingPhoneField({initialCountry,value,busy,half,onChange}:{initialCountry:string;value:string;busy:boolean;half:boolean;onChange:(phone:string)=>void}) {
  const [country,setCountry]=useState(()=>readPhoneInput(value,initialCountry).country);
  const [national,setNational]=useState(()=>readPhoneInput(value,initialCountry).national);
  const [open,setOpen]=useState(false);
  const update=(nextCountry:string,nextNational:string)=>{
    setCountry(nextCountry);setNational(nextNational);
    onChange(internationalPhone(nextCountry,nextNational));
  };
  return <View style={[s.field,half&&s.half]}>
    <Text style={s.label}>Teléfono de contacto (opcional)</Text>
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel={`Prefijo telefónico: ${COUNTRIES.find(([code])=>code===country)?.[1]??'Seleccionar país'}`} accessibilityState={{disabled:busy,expanded:open}} disabled={busy} onPress={()=>setOpen(true)} style={s.prefix}>
        <Text style={s.text}>{CALLING_CODES[country]?`${country} +${CALLING_CODES[country]}`:'Código'}</Text>
        <Ionicons name="chevron-down" size={14} color={appColor('#71717A')}/>
      </Pressable>
      <TextInput accessibilityLabel="Número de teléfono sin código de país" value={national} onChangeText={value=>{const next=readPhoneInput(value,country);update(next.country,next.national);}} editable={!busy} keyboardType="phone-pad" autoComplete="tel-national" placeholder="Tu número" placeholderTextColor={appColor('#92929F')} maxLength={40} style={[s.text,s.input]}/>
    </View>
    {!!national&&!CALLING_CODES[country]&&<Text accessibilityRole="alert" style={s.hint}>Selecciona el país de tu teléfono.</Text>}
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
      <View style={s.overlay}><View accessibilityViewIsModal style={s.card}>
        <View style={s.header}><Text accessibilityRole="header" style={s.title}>País del teléfono</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar prefijos telefónicos" onPress={()=>setOpen(false)} style={s.close}><Ionicons name="close" size={22} color={appColor('#71717A')}/></Pressable></View>
        <ScrollView keyboardShouldPersistTaps="handled">{COUNTRIES.map(([code,label])=><Pressable key={code} accessibilityRole="radio" accessibilityState={{checked:code===country}} aria-checked={code===country} onPress={()=>{update(code,national.replace(/\D/g,''));setOpen(false);}} style={[s.country,code===country&&s.selected]}><Text style={[s.text,s.countryName]}>{label}</Text><Text style={s.text}>+{CALLING_CODES[code]}</Text>{code===country&&<Ionicons name="checkmark" size={18} color={appColor('#6D5DFB')}/>}</Pressable>)}</ScrollView>
      </View></View>
    </Modal>
  </View>;
}
const font=Platform.OS==='web'?'Inter':undefined;
const s=StyleSheet.create({
  field:{gap:8},half:{flex:1,minWidth:0},label:{fontFamily:font,fontSize:13,fontWeight:'500',color:appColor('#18181B')},
  row:{flexDirection:'row',minHeight:48,borderWidth:1,borderColor:appColor('#D4D4D8','border'),borderRadius:10,backgroundColor:appColor('#FFFFFF','surface')},
  prefix:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:10,borderRightWidth:1,borderRightColor:appColor('#D4D4D8','border')},
  text:{fontFamily:font,fontSize:14,color:appColor('#18181B')},input:{flex:1,minWidth:0,paddingHorizontal:12,paddingVertical:12},hint:{fontFamily:font,fontSize:12,color:appColor('#BE123C')},
  overlay:{flex:1,alignItems:'center',justifyContent:'center',padding:24,backgroundColor:'rgba(0,0,0,0.4)'},card:{width:'100%',maxWidth:430,maxHeight:'80%',padding:16,borderRadius:20,backgroundColor:appColor('#FFFFFF','surface')},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingBottom:12},title:{fontFamily:font,fontSize:17,fontWeight:'600',color:appColor('#18181B')},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},
  country:{minHeight:48,flexDirection:'row',alignItems:'center',gap:12,paddingHorizontal:12,borderRadius:10},countryName:{flex:1},selected:{backgroundColor:appColor('#EEECFF','surface')},
});
