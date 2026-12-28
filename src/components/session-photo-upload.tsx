import { useNativeTheme } from './native-theme';
import { releaseClinicalUpload } from '@/lib/clinical-upload-file';
import {useEffect,useRef,useState,type ComponentProps} from 'react';
import {Platform,Pressable,Text as NativeText,View} from 'react-native';
import {uploadSessionPhoto} from '@/lib/session-photo-repository';
import {photoError,type PhotoUpload} from '@/lib/session-photo-model';
import {ClinicalFilePicker,type ClinicalUpload} from './clinical-file-picker';
import {appColor} from './app-colors';
function Text({style,...props}:ComponentProps<typeof NativeText>){
 const { themeStyle } = useNativeTheme();
return <NativeText {...props} style={themeStyle([{fontFamily:Platform.OS==='web'?'Inter':undefined,fontSize:12,lineHeight:19,color:appColor('#52525B')},style])}/>;}

type Queued=PhotoUpload&{error:string};
export function SessionPhotoUpload({clinicId,patientId,sessionId,onChanged,onBusy}:{clinicId:string;patientId:string;sessionId:string;onChanged:()=>void;onBusy:(id:string,busy:boolean)=>void}){
 const { themeStyle } = useNativeTheme();

  const [queue,setQueue]=useState<Queued[]>([]);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
  const alive=useRef(true);const lock=useRef(false);const urls=useRef(new Set<string>());
  useEffect(()=>{alive.current=true;const managedUrls=urls.current;return()=>{alive.current=false;managedUrls.forEach(url=>releaseClinicalUpload(url));};},[]);
  useEffect(()=>()=>{if(lock.current)onBusy(sessionId,false);},[onBusy,sessionId]);
  const work=async(items:Queued[])=>{
    if(lock.current)return;lock.current=true;setBusy(true);setMessage('');onBusy(sessionId,true);let completed=0;
    try{for(const item of items){if(!alive.current)break;
      try{await uploadSessionPhoto(clinicId,patientId,sessionId,item);completed++;urls.current.delete(item.url);releaseClinicalUpload(item.url);if(alive.current)setQueue(q=>q.filter(row=>row.requestKey!==item.requestKey));}
      catch(error){if(alive.current)setQueue(q=>q.map(row=>row.requestKey===item.requestKey?{...row,error:photoError(error)}:row));}
    }}finally{lock.current=false;if(alive.current){setBusy(false);setMessage(completed?`${completed} fotografías guardadas.`:'Revisa las subidas pendientes.');onChanged();onBusy(sessionId,false);}}
  };
  const select=(files:ClinicalUpload[])=>{
    if(lock.current||queue.length+files.length>10){files.forEach(file=>releaseClinicalUpload(file.url));setMessage('Puedes gestionar hasta 10 fotografías a la vez.');return;}
    const items=files.map(file=>({...file,requestKey:`photo-${Date.now()}-${Math.random().toString(36).slice(2)}`,error:''}));
    items.forEach(item=>urls.current.add(item.url));setQueue(q=>[...q,...items]);void work(items);
  };
  return <View style={themeStyle({gap:8})}>
    <View style={themeStyle(busy?{pointerEvents:'none',opacity:.55}:undefined)}><ClinicalFilePicker imagesOnly label="Añadir fotografías a esta atención" onFiles={select}/></View>
    {busy&&<Text accessibilityLiveRegion="polite">Subiendo fotografías…</Text>}
    {!!message&&<Text accessibilityLiveRegion="polite" style={themeStyle({fontSize:12,color:appColor('#71717A')})}>{message}</Text>}
    {queue.map(item=><View key={item.requestKey} style={themeStyle({gap:6,padding:10,borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:8})}><Text>{item.name}</Text>{!!item.error&&<><Text accessibilityRole="alert" style={themeStyle({fontSize:12,color:appColor('#BE123C')})}>{item.error}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Reintentar ${item.name}`} disabled={busy} onPress={()=>void work([item])}><Text style={themeStyle({color:appColor('#6D5DFB')})}>Reintentar subida</Text></Pressable></>}</View>)}
  </View>;
}
