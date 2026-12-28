import {useEffect,useRef,useState} from 'react';
import {Image} from 'expo-image';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import {releaseClinicalUpload} from '@/lib/clinical-upload-file';
import {uploadSessionPhoto} from '@/lib/session-photo-repository';
import {photoError,validatePhoto,type PhotoUpload} from '@/lib/session-photo-model';
import {ClinicalFilePicker,type ClinicalUpload} from './clinical-file-picker';
import {useNativeTheme} from './native-theme';
import {appColor} from './app-colors';

type PendingPhoto=PhotoUpload & {error:string};
export function useDraftSessionPhotos(clinicId:string,patientId:string){
 const [files,setFiles]=useState<PendingPhoto[]>([]);
 const [error,setError]=useState('');
 const queue=useRef<PendingPhoto[]>([]);
 const locked=useRef(false);
 const urls=useRef(new Set<string>());
 const update=(items:PendingPhoto[])=>{queue.current=items;setFiles(items);};
 const reset=()=>{urls.current.forEach(releaseClinicalUpload);urls.current.clear();update([]);setError('');};
 useEffect(()=>{const managed=urls.current;return()=>{managed.forEach(releaseClinicalUpload);managed.clear();};},[]);
 const select=(uploads:ClinicalUpload[])=>{
  if(locked.current){uploads.forEach(file=>releaseClinicalUpload(file.url));return;}
  const accepted:PendingPhoto[]=[];let message='';
  for(const file of uploads){
   const item={...file,requestKey:`photo-${Date.now()}-${Math.random().toString(36).slice(2)}`,error:''};
   const invalid=validatePhoto(item);
   if(invalid||queue.current.length+accepted.length>=10){releaseClinicalUpload(file.url);message=invalid||'Máximo 10 fotografías por registro.';}
   else{accepted.push(item);urls.current.add(item.url);}
  }
  update([...queue.current,...accepted]);setError(message);
 };
 const remove=(key:string)=>{
  if(locked.current)return;
  const item=queue.current.find(file=>file.requestKey===key);
  if(item){releaseClinicalUpload(item.url);urls.current.delete(item.url);}
  update(queue.current.filter(file=>file.requestKey!==key));
 };
 const upload=async(sessionId:string)=>{
  if(locked.current)throw new Error('Espera a que terminen las fotografías.');
  locked.current=true;
  try{
   for(const item of [...queue.current]){
    try{
     await uploadSessionPhoto(clinicId,patientId,sessionId,item);
     urls.current.delete(item.url);releaseClinicalUpload(item.url);
     update(queue.current.filter(file=>file.requestKey!==item.requestKey));
    }catch(failure){update(queue.current.map(file=>file.requestKey===item.requestKey?{...file,error:photoError(failure)}:file));}
   }
   return queue.current.length===0;
  }finally{locked.current=false;}
 };
 return{files,error,select,remove,reset,upload};
}

export function DraftSessionPhotos({draft,disabled}:{draft:ReturnType<typeof useDraftSessionPhotos>;disabled:boolean}){
 const {themeStyle:t,themeColor}=useNativeTheme();
 return <View style={t(s.panel)}>
  <View style={s.heading}>
   <Ionicons name="images-outline" size={21} color={themeColor(appColor('#5945D5'))}/>
   <View style={s.flex}><Text style={t(s.title)}>Fotografías de la sesión <Text style={t(s.hint)}>(opcional)</Text></Text>
    <Text style={t(s.hint)}>JPG, PNG o WEBP · Hasta 20 MB por foto.</Text></View>
   {!!draft.files.length&&<Text style={t(s.hint)}>{draft.files.length}/10</Text>}
  </View>
  <View pointerEvents={disabled?'none':'auto'} style={disabled?s.disabled:undefined}>
   <ClinicalFilePicker imagesOnly label="Añadir imágenes" onFiles={draft.select}/>
  </View>
  {!!draft.error&&<Text accessibilityRole="alert" style={t(s.error)}>{draft.error}</Text>}
  {!!draft.files.length&&<View style={s.grid}>{draft.files.map(file=><View key={file.requestKey} style={s.tile}>
   <Image source={{uri:file.url}} style={t(s.image)} contentFit="cover" accessibilityLabel={file.name}/>
   <Text numberOfLines={1} style={t(s.hint)}>{file.name}</Text>
   {!!file.error&&<Text accessibilityRole="alert" style={t(s.error)}>{file.error}</Text>}
   <Pressable accessibilityRole="button" accessibilityLabel={`Quitar imagen ${file.name}`} disabled={disabled}
    onPress={()=>draft.remove(file.requestKey)} style={s.remove}><Ionicons name="close-circle-outline" size={16}
    color={themeColor(appColor('#5945D5'))}/><Text style={t(s.action)}>Quitar</Text></Pressable>
  </View>)}</View>}
  <Text style={t(s.hint)}>Se guardarán con esta sesión y su tratamiento.</Text>
 </View>;
}
const s=StyleSheet.create({
 panel:{padding:16,gap:12,borderRadius:14,borderWidth:1,borderColor:appColor('#D8D0FF','border'),backgroundColor:appColor('#F6F4FF','surface')},
 heading:{flexDirection:'row',alignItems:'center',gap:10},flex:{flex:1,minWidth:0,gap:3},
 title:{fontFamily:'Inter',fontSize:13,lineHeight:20,fontWeight:'600',color:appColor('#18181B')},
 hint:{fontFamily:'Inter',fontSize:11,lineHeight:17,color:appColor('#626277'),fontWeight:'400'},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:12},tile:{width:150,maxWidth:'100%',gap:4},
 image:{width:'100%',height:110,borderRadius:10,backgroundColor:appColor('#FFFFFF','surface')},
 remove:{flexDirection:'row',alignItems:'center',gap:5,minHeight:44},
 action:{fontFamily:'Inter',fontSize:12,color:appColor('#5945D5')},
 error:{fontFamily:'Inter',fontSize:12,lineHeight:18,color:appColor('#BE123C')},disabled:{opacity:0.5},
});
