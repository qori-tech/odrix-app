import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { calendarCells, calendarDate, calendarDateAllowed, displayCalendarDate, parseCalendarDate } from '@/lib/date-field-model';
import { appColor } from './app-colors';
import { useNativeTheme } from './native-theme';

const MONTHS=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
export function ClinicalDateInput({label,value,onChange,disabled=false,min,max}:{label:string;value:string;onChange:(value:string)=>void;disabled?:boolean;min?:string;max?:string}) {
  const {themeStyle,themeColor}=useNativeTheme();
  const now=new Date();
  const [open,setOpen]=useState(false);
  const [page,setPage]=useState({year:now.getFullYear(),month:now.getMonth()});
  const [mode,setMode]=useState<'days'|'months'|'years'>('days');
  const today=calendarDate(now.getFullYear(),now.getMonth(),now.getDate());
  const show=()=>{
    const initial=parseCalendarDate(value)||parseCalendarDate(max&&today>max?max:min&&today<min?min:today)!;
    setPage({year:initial.year,month:initial.month});setMode('days');setOpen(true);
  };
  const choose=(date:string)=>{if(calendarDateAllowed(date,min,max)){onChange(date);setOpen(false);}};
  const move=(direction:number)=>{
    const date=new Date(Date.UTC(page.year,page.month+direction,1));
    setPage({year:date.getUTCFullYear(),month:date.getUTCMonth()});
  };
  const firstYear=parseCalendarDate(min??'')?.year??1900;
  const lastYear=parseCalendarDate(max??'')?.year??Math.max(now.getFullYear()+20,page.year);
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value?displayCalendarDate(value):'Elegir fecha'}`} accessibilityState={{disabled,expanded:open}} disabled={disabled} onPress={show} style={themeStyle(s.input)}>
      <Text style={themeStyle([s.inputText,!value&&s.muted])}>{value?displayCalendarDate(value):'Seleccionar fecha'}</Text><Ionicons name="calendar-outline" size={18} color={themeColor(appColor('#6D5DFB','text'))}/>
    </Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}>
      <View style={themeStyle(s.overlay)}><View accessibilityViewIsModal style={themeStyle(s.card)}>
        <View style={themeStyle(s.header)}><Text accessibilityRole="header" style={themeStyle(s.title)}>{label.replace(/\s*\*$/,'')}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar calendario" onPress={()=>setOpen(false)} style={s.icon}><Ionicons name="close" size={22} color={themeColor(appColor('#71717A','text'))}/></Pressable></View>
        <View style={themeStyle(s.navigation)}>
          <Pressable accessibilityRole="button" accessibilityLabel="Mes anterior" onPress={()=>move(-1)} style={s.icon}><Ionicons name="chevron-back" size={20} color={themeColor(appColor('#6D5DFB','text'))}/></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Elegir mes" onPress={()=>setMode(mode==='months'?'days':'months')} style={s.month}><Text style={themeStyle(s.text)}>{MONTHS[page.month]}</Text><Ionicons name="chevron-down" size={13} color={themeColor(appColor('#71717A','text'))}/></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Elegir año" onPress={()=>setMode(mode==='years'?'days':'years')} style={s.month}><Text style={themeStyle(s.text)}>{page.year}</Text><Ionicons name="chevron-down" size={13} color={themeColor(appColor('#71717A','text'))}/></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Mes siguiente" onPress={()=>move(1)} style={s.icon}><Ionicons name="chevron-forward" size={20} color={themeColor(appColor('#6D5DFB','text'))}/></Pressable>
        </View>
        {mode==='days'?<>
          <View style={s.week}>{['L','M','X','J','V','S','D'].map((day,index)=><Text key={index} style={themeStyle(s.weekday)}>{day}</Text>)}</View>
          <View style={s.days}>{calendarCells(page.year,page.month).map((day,index)=>{
            if(day===null)return <View key={index} style={s.day}/>;
            const date=calendarDate(page.year,page.month,day),allowed=calendarDateAllowed(date,min,max),selected=date===value;
            return <Pressable key={index} accessibilityRole="button" accessibilityLabel={`${day} de ${MONTHS[page.month]} de ${page.year}`} accessibilityState={{selected,disabled:!allowed}} disabled={!allowed} onPress={()=>choose(date)} style={themeStyle([s.day,selected&&s.selected,!allowed&&s.disabled])}><Text style={themeStyle([s.text,selected&&s.selectedText])}>{day}</Text></Pressable>;
          })}</View>
        </>:<ScrollView style={s.picker} keyboardShouldPersistTaps="handled"><View style={s.options}>{(mode==='months'?MONTHS:Array.from({length:Math.max(0,lastYear-firstYear+1)},(_,index)=>lastYear-index)).map((item,index)=><Pressable key={item} accessibilityRole="button" onPress={()=>{setPage(current=>mode==='months'?{...current,month:index}:{...current,year:Number(item)});setMode('days');}} style={themeStyle(s.option)}><Text style={themeStyle(s.text)}>{item}</Text></Pressable>)}</View></ScrollView>}
        <View style={themeStyle(s.footer)}><Pressable accessibilityRole="button" disabled={!calendarDateAllowed(today,min,max)} onPress={()=>choose(today)} style={s.action}><Text style={themeStyle(s.link)}>Hoy</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>{onChange('');setOpen(false);}} style={s.action}><Text style={themeStyle(s.muted)}>Borrar fecha</Text></Pressable></View>
      </View></View>
    </Modal>
  </>;
}
const s=StyleSheet.create({
  input:{minHeight:Platform.OS==='web'?44:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,borderWidth:1,borderColor:appColor('#D4D4D8','border'),borderRadius:8,paddingHorizontal:12,paddingVertical:10},inputText:{fontFamily:'Inter',fontSize:13,color:appColor('#18181B','text')},
  muted:{fontFamily:'Inter',fontSize:12,color:appColor('#71717A','text')},overlay:{flex:1,alignItems:'center',justifyContent:'center',padding:12,backgroundColor:'rgba(0,0,0,0.4)'},card:{width:'100%',maxWidth:370,maxHeight:'90%',borderRadius:20,padding:16,backgroundColor:appColor('#FFFFFF','surface'),gap:8},
  header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},title:{flex:1,fontFamily:'Inter',fontSize:14,fontWeight:'600',color:appColor('#18181B','text')},icon:{width:40,height:44,alignItems:'center',justifyContent:'center'},navigation:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},month:{minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:4},text:{fontFamily:'Inter',fontSize:13,color:appColor('#18181B','text')},week:{flexDirection:'row'},weekday:{width:'14.2857%',textAlign:'center',fontFamily:'Inter',fontSize:11,color:appColor('#71717A','text'),paddingVertical:8},days:{flexDirection:'row',flexWrap:'wrap'},day:{width:'14.2857%',height:40,alignItems:'center',justifyContent:'center',borderRadius:10},selected:{backgroundColor:'#6D5DFB'},selectedText:{color:'#FFFFFF',fontWeight:'600'},disabled:{opacity:0.25},picker:{maxHeight:260},options:{flexDirection:'row',flexWrap:'wrap',gap:6},option:{width:'31%',minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:8,backgroundColor:appColor('#F8F9FC','surface')},footer:{flexDirection:'row',justifyContent:'space-between',borderTopWidth:1,borderTopColor:appColor('#E4E4E7','border'),marginTop:8,paddingTop:4},action:{minHeight:44,paddingHorizontal:8,justifyContent:'center'},link:{fontFamily:'Inter',fontSize:12,color:appColor('#6D5DFB','text'),fontWeight:'600'},
});
