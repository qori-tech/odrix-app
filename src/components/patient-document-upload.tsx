import { useNativeTheme } from './native-theme';
import { releaseClinicalUpload } from '@/lib/clinical-upload-file';
import {useEffect,useRef,useState} from 'react';
import {Platform,Pressable,Text,View} from 'react-native';
import {uploadPatientDocument} from '@/lib/patient-document-repository';
import {documentError,validateDocument,type DocumentUpload} from '@/lib/patient-document-model';
import {ClinicalFilePicker,type ClinicalUpload} from './clinical-file-picker';
import {appColor} from './app-colors';
type Queued=DocumentUpload&{error:string};
const text={fontFamily:Platform.OS==='web'?'Inter':undefined,fontSize:12,lineHeight:19,color:appColor('#52525B')};
export function PatientDocumentUpload({clinicId,patientId,metadata,disabled,onChanged,onBusy}:{clinicId:string;patientId:string;metadata:Pick<DocumentUpload,'category'|'date'|'planId'|'note'>;disabled:boolean;onChanged:()=>void;onBusy:(id:string,busy:boolean)=>void}){
 const { themeStyle } = useNativeTheme();

  const [queue,setQueue]=useState<Queued[]>([]);const [busy,setBusy]=useState(false);const [message,setMessage]=useState('');
  const alive=useRef(true);const lock=useRef(false);const urls=useRef(new Set<string>());
  useEffect(()=>{alive.current=true;const managed=urls.current;return()=>{alive.current=false;managed.forEach(url=>releaseClinicalUpload(url));};},[]);
  useEffect(()=>()=>{if(lock.current)onBusy('upload',false);},[onBusy]);
  const release=(file:Queued)=>{urls.current.delete(file.url);releaseClinicalUpload(file.url);setQueue(q=>q.filter(row=>row.requestKey!==file.requestKey));};
  const work=async(items:Queued[])=>{
    if(lock.current||disabled)return;lock.current=true;setBusy(true);setMessage('');onBusy('upload',true);let completed=0;
    try{for(const item of items){if(!alive.current)break;const validation=validateDocument(item);
      if(validation){setQueue(q=>q.map(row=>row.requestKey===item.requestKey?{...row,error:validation}:row));continue;}
      try{await uploadPatientDocument(clinicId,patientId,item);completed++;if(alive.current)release(item);}
      catch(error){if(alive.current)setQueue(q=>q.map(row=>row.requestKey===item.requestKey?{...row,error:documentError(error)}:row));}
    }}finally{lock.current=false;if(alive.current){setBusy(false);setMessage(completed?`${completed} archivos guardados.`:'Revisa las subidas pendientes.');onChanged();onBusy('upload',false);}}
  };
  const select=(files:ClinicalUpload[])=>{
    if(lock.current||disabled||queue.length+files.length>10){files.forEach(file=>releaseClinicalUpload(file.url));setMessage('Puedes gestionar hasta 10 archivos en la cola.');return;}
    const items=files.map(file=>({...file,...metadata,requestKey:`document-${Date.now()}-${Math.random().toString(36).slice(2)}`,error:''}));
    items.forEach(item=>urls.current.add(item.url));setQueue(q=>[...q,...items]);void work(items);
  };
  return <View style={themeStyle({gap:8})}>
    <View style={themeStyle(busy||disabled?{pointerEvents:'none',opacity:.5}:undefined)}><ClinicalFilePicker label="Subir documentos privados" onFiles={select}/></View>
    {busy&&<Text style={themeStyle(text)} accessibilityLiveRegion="polite">Subiendo documentos…</Text>}
    {!!message&&<Text style={themeStyle(text)} accessibilityLiveRegion="polite">{message}</Text>}
    {queue.map(item=><View key={item.requestKey} style={themeStyle({gap:8,padding:12,borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:8})}><Text style={themeStyle(text)}>{item.name} · {item.category}</Text>{!!item.error&&<Text accessibilityRole="alert" style={themeStyle([text,{color:appColor('#BE123C')}])}>{item.error}</Text>}<View style={themeStyle({flexDirection:'row',gap:16})}>
      {!!item.error&&<Pressable accessibilityRole="button" accessibilityLabel={`Reintentar ${item.name}`} disabled={busy||disabled} onPress={()=>void work([item])}><Text style={themeStyle([text,{color:appColor('#6D5DFB')}])}>Reintentar subida</Text></Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel={`Quitar ${item.name} de la cola`} disabled={busy} onPress={()=>release(item)}><Text style={themeStyle(text)}>Quitar de la cola</Text></Pressable>
    </View></View>)}
  </View>;
}
