import type { User } from '@supabase/supabase-js';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { appColor } from './app-colors';
import { detectDeviceTimezone } from '@/lib/device-timezone';
import { COUNTRIES, CURRENCY_LABELS, POSITIONS, suggestedCountry, suggestedCurrency, validateOnboarding, type OnboardingDraft } from '@/lib/clinic-onboarding-model';
import { SERVICE_CURRENCIES } from './service-model';
import { OnboardingPhoneField } from './onboarding-phone-field';

export function ClinicOnboardingForm({ user, busy, onSubmit }: { user:User; busy:boolean; onSubmit:(draft:OnboardingDraft)=>Promise<void> }) {
  const { width } = useWindowDimensions();
  const wide = Platform.OS === 'web' && width >= 900;
  const [step,setStep]=useState<1|2>(1);
  const [countryOpen,setCountryOpen]=useState(false);
  const [error,setError]=useState('');
  const [draft,setDraft]=useState<OnboardingDraft>(()=>{
    let locale='';try{locale=Intl.DateTimeFormat().resolvedOptions().locale;}catch{}
    const country=suggestedCountry(detectDeviceTimezone(),locale);
    const fullName=user.user_metadata?.full_name??user.user_metadata?.name;
    return { fullName:typeof fullName==='string'?fullName.slice(0,120):'',phone:'',position:'both',clinicName:'',country,currency:suggestedCurrency(country) };
  });
  const change=<K extends keyof OnboardingDraft>(key:K,value:OnboardingDraft[K])=>{setDraft(previous=>({...previous,[key]:value}));setError('');};
  const advance=()=>{
    if(draft.phone&&!draft.phone.startsWith('+')){setError('Selecciona el país de tu teléfono.');return;}
    const invalid=validateOnboarding(draft,step);if(invalid){setError(invalid);return;}
    setError('');if(step===1)setStep(2);else void onSubmit({...draft});
  };
  return <View style={[s.form,wide&&s.formWide]}>
    <View style={s.steps}>{['Sobre ti','Tu clínica'].map((label,index)=><View key={label} style={[s.step,step===index+1&&s.stepActive]}><Text style={[s.stepNumber,step===index+1&&s.stepNumberActive]}>{index+1}</Text><Text style={[s.stepLabel,step===index+1&&s.stepLabelActive]}>{label}</Text></View>)}</View>
    <View style={s.heading}><Text accessibilityRole="header" style={s.title}>{step===1?'Empecemos por ti':'Dale nombre a tu espacio'}</Text><Text style={s.hint}>{step===1?'Unos datos para personalizar tu cuenta.':'Podrás completar los horarios y servicios después.'}</Text></View>
    {step===1?<>
      <View style={[s.grid,wide&&s.gridWide]}>
      <Field half={wide} label="Tu nombre completo" value={draft.fullName} onChangeText={value=>change('fullName',value)} placeholder="Ej. Carla Aguirre" maxLength={120} busy={busy} autoComplete="name" />
      <OnboardingPhoneField half={wide} initialCountry={draft.country} value={draft.phone} busy={busy} onChange={value=>change('phone',value)} />
      </View>
      <View style={s.field}><Text style={s.label}>¿Cuál es tu cargo?</Text><View style={s.options}>{POSITIONS.map(position=><Choice key={position.value} label={position.label} selected={draft.position===position.value} disabled={busy} onPress={()=>change('position',position.value)}/>)}</View><Text style={s.hint}>Como creador, tendrás la administración de tu clínica.</Text></View>
    </>:<>
      <View style={[s.grid,wide&&s.gridWide]}>
      <Field half={wide} label="Nombre de tu clínica" value={draft.clinicName} onChangeText={value=>change('clinicName',value)} placeholder="Ej. Clínica Dental Aurora" maxLength={120} busy={busy}/>
      <View style={[s.field,wide&&s.half]}><Text style={s.label}>País</Text><Pressable accessibilityRole="button" accessibilityLabel="Seleccionar país de la clínica" accessibilityState={{disabled:busy,expanded:countryOpen}} disabled={busy} onPress={()=>setCountryOpen(true)} style={s.select}><Text style={[s.selectText,!draft.country&&s.placeholder]}>{COUNTRIES.find(([code])=>code===draft.country)?.[1]??'Selecciona tu país'}</Text><Ionicons name="chevron-down" size={17} color={appColor('#71717A')}/></Pressable></View>
      </View>
      <View style={s.field}><Text style={s.label}>Moneda de trabajo</Text><View style={s.options}>{SERVICE_CURRENCIES.map(currency=><Choice key={currency} label={`${currency} · ${CURRENCY_LABELS[currency]}`} selected={draft.currency===currency} disabled={busy} onPress={()=>change('currency',currency)}/>)}</View></View>
      <View style={s.automatic}><Ionicons name="time-outline" size={16} color={appColor('#6D5DFB')}/><Text style={s.automaticText}>La zona horaria se toma de tu dispositivo.</Text></View>
    </>}
    {!!error&&<Text accessibilityRole="alert" style={s.error}>{error}</Text>}
    <View style={[s.actions,wide&&s.actionsWide]}>{step===2&&<Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setStep(1);setError('');}} style={s.back}><Ionicons name="arrow-back" size={18} color={appColor('#71717A')}/><Text style={s.backText}>Atrás</Text></Pressable>}<Pressable accessibilityRole="button" accessibilityLabel={step===1?'Continuar a los datos de la clínica':'Crear mi clínica'} disabled={busy} accessibilityState={{disabled:busy,busy}} onPress={advance} style={({pressed})=>[s.primary,wide&&s.primaryWide,(pressed||busy)&&{opacity:.65}]}><Text style={s.primaryText}>{busy?'Guardando…':step===1?'Continuar':'Crear mi clínica'}</Text><Ionicons name="arrow-forward" size={18} color="#FFFFFF"/></Pressable></View>
    <Modal visible={countryOpen} transparent animationType="fade" onRequestClose={()=>setCountryOpen(false)}><View style={s.overlay}><View accessibilityViewIsModal style={s.countryCard}><View style={s.countryHeader}><Text accessibilityRole="header" style={s.title}>País de tu clínica</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar selección de país" onPress={()=>setCountryOpen(false)} style={s.close}><Ionicons name="close" size={22} color={appColor('#71717A')}/></Pressable></View><ScrollView keyboardShouldPersistTaps="handled">{COUNTRIES.map(([code,label])=><Pressable key={code} accessibilityRole="radio" accessibilityState={{checked:code===draft.country}} aria-checked={code===draft.country} onPress={()=>{setDraft(previous=>({...previous,country:code,currency:suggestedCurrency(code)}));setError('');setCountryOpen(false);}} style={[s.countryRow,draft.country===code&&s.stepActive]}><Text style={s.selectText}>{label}</Text>{draft.country===code&&<Ionicons name="checkmark" color={appColor('#6D5DFB')} size={20}/>}</Pressable>)}</ScrollView></View></View></Modal>
  </View>;
}
function Field({label,busy,half=false,...props}:React.ComponentProps<typeof TextInput>&{label:string;busy:boolean;half?:boolean}) {
  return <View style={[s.field,half&&s.half]}><Text style={s.label}>{label}</Text><TextInput {...props} accessibilityLabel={label} editable={!busy} autoCorrect={false} placeholderTextColor={appColor('#92929F')} style={s.input}/></View>;
}
function Choice({label,selected,disabled,onPress}:{label:string;selected:boolean;disabled:boolean;onPress:()=>void}) {
  return <Pressable accessibilityRole="radio" accessibilityState={{checked:selected,disabled}} aria-checked={selected} disabled={disabled} onPress={onPress} style={[s.choice,selected&&s.choiceSelected]}><Text style={[s.choiceText,selected&&s.stepLabelActive]}>{label}</Text></Pressable>;
}
const font=Platform.OS==='web'?'Inter':undefined;
const s=StyleSheet.create({
  form:{gap:20,marginTop:4},formWide:{gap:18},grid:{gap:20},gridWide:{flexDirection:'row',gap:24},half:{flex:1,minWidth:0},actionsWide:{justifyContent:'flex-end'},primaryWide:{flex:0,minWidth:220},steps:{flexDirection:'row',gap:8,padding:4,borderRadius:14,backgroundColor:appColor('#F8F9FC','surface')},step:{flex:1,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',paddingVertical:10,borderRadius:11},stepActive:{backgroundColor:appColor('#EEECFF','surface')},stepNumber:{width:22,height:22,borderRadius:11,textAlign:'center',lineHeight:22,fontFamily:font,fontSize:11,color:appColor('#71717A'),backgroundColor:appColor('#FFFFFF','surface')},stepNumberActive:{color:'#FFFFFF',backgroundColor:'#6D5DFB'},stepLabel:{fontFamily:font,fontSize:12,color:appColor('#71717A')},stepLabelActive:{color:appColor('#6D5DFB'),fontWeight:'600'},heading:{gap:5},title:{fontFamily:font,fontSize:17,fontWeight:'600',color:appColor('#18181B')},hint:{fontFamily:font,fontSize:12,lineHeight:18,color:appColor('#71717A')},field:{gap:8},label:{fontFamily:font,fontSize:13,fontWeight:'500',color:appColor('#18181B')},input:{minHeight:48,borderWidth:1,borderColor:appColor('#D4D4D8','border'),borderRadius:10,paddingHorizontal:13,paddingVertical:12,fontFamily:font,fontSize:14,color:appColor('#18181B'),backgroundColor:appColor('#FFFFFF','surface')},options:{flexDirection:'row',flexWrap:'wrap',gap:8},choice:{minHeight:44,justifyContent:'center',paddingHorizontal:14,paddingVertical:10,borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:11},choiceSelected:{backgroundColor:appColor('#EEECFF','surface'),borderColor:appColor('#6D5DFB','border')},choiceText:{fontFamily:font,fontSize:12,color:appColor('#52525B')},select:{minHeight:48,paddingHorizontal:13,borderRadius:10,borderWidth:1,borderColor:appColor('#D4D4D8','border'),flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12},selectText:{fontFamily:font,fontSize:14,color:appColor('#18181B')},placeholder:{color:appColor('#92929F')},automatic:{flexDirection:'row',gap:8,alignItems:'center',padding:12,borderRadius:10,backgroundColor:appColor('#F8F9FC','surface')},automaticText:{flex:1,fontFamily:font,fontSize:11,lineHeight:17,color:appColor('#71717A')},actions:{flexDirection:'row',gap:12,alignItems:'center'},primary:{flex:1,minHeight:48,borderRadius:10,backgroundColor:'#6D5DFB',paddingHorizontal:16,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},primaryText:{fontFamily:font,fontSize:14,fontWeight:'600',color:'#FFFFFF'},back:{minHeight:48,flexDirection:'row',alignItems:'center',gap:8,paddingRight:12},backText:{fontFamily:font,fontSize:13,color:appColor('#71717A')},error:{fontFamily:font,fontSize:12,lineHeight:19,color:appColor('#BE123C')},overlay:{flex:1,alignItems:'center',justifyContent:'center',padding:24,backgroundColor:'rgba(0,0,0,0.4)'},countryCard:{width:'100%',maxWidth:430,maxHeight:'80%',padding:16,borderRadius:20,backgroundColor:appColor('#FFFFFF','surface')},countryHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingBottom:12,gap:12},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},countryRow:{minHeight:48,paddingHorizontal:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderRadius:10},
});
