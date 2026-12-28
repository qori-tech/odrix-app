import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from './auth-provider';
import { useActiveClinic } from './clinic-access';
import { useNativeTheme } from './native-theme';
import { mobilePalette as C } from './mobile-ui';
import { clinicalFileError, type PrivateClinicalRecord } from '@/lib/clinical-file-model';
import { releaseNativeClinicalFile } from '@/lib/native-clinical-cache';
import { downloadNativeClinicalFile, openNativeClinicalFile, saveNativeClinicalFile, shareNativeClinicalFile } from '@/lib/native-clinical-file';

type AttachmentScope = { key: string; active: boolean; version: number; uri: string; locked: boolean };
export function NativePrivateAttachment({record,kind}:{record:PrivateClinicalRecord;kind:'photo'|'document'}) {
  const {themeStyle:ts,themeColor:tc}=useNativeTheme();
  const {session}=useAuth();const {clinic}=useActiveClinic();const insets=useSafeAreaInsets();
  const key=`${session?.user.id}:${clinic.id}:${record.id}:${record.object_path}`;
  const scope=useRef<AttachmentScope|null>(null);
  const [loaded,setLoaded]=useState<{key:string;uri:string}|null>(null);
  const [operation,setOperation]=useState({key:'',busy:false});
  const [failure,setFailure]=useState({key:'',text:''});const [feedback,setFeedback]=useState({key:'',text:''});
  const [expandedKey,setExpandedKey]=useState<string|null>(null);
  const uri=loaded?.key===key?loaded.uri:'';const busy=operation.key===key&&operation.busy;
  const error=failure.key===key?failure.text:'';const message=feedback.key===key?feedback.text:'';
  const image=record.mime.startsWith('image/');
  useEffect(()=>{
    const owner:AttachmentScope={key,active:true,version:0,uri:'',locked:false};scope.current=owner;
    const subscription=AppState.addEventListener('change',state=>{
      if(state==='background'){
        owner.version++;if(owner.uri)releaseNativeClinicalFile(owner.uri);owner.uri='';
        setLoaded(null);setExpandedKey(null);
      }
    });
    return()=>{owner.active=false;owner.version++;subscription.remove();if(owner.uri)releaseNativeClinicalFile(owner.uri);owner.uri='';};
  },[key]);
  const close=()=>{
    const owner=scope.current;if(!owner||owner.key!==key)return;
    owner.version++;if(owner.uri)releaseNativeClinicalFile(owner.uri);owner.uri='';
    setLoaded(null);setExpandedKey(null);setFeedback({key,text:''});setFailure({key,text:''});
  };
  const load=async()=>{
    const owner=scope.current;if(!owner?.active||owner.key!==key||owner.locked||!session)return;
    owner.locked=true;setOperation({key,busy:true});setFailure({key,text:''});setFeedback({key,text:''});
    const version=owner.version;
    try{
      const next=await downloadNativeClinicalFile(record,kind,clinic.id);
      if(owner.active&&version===owner.version){if(owner.uri)releaseNativeClinicalFile(owner.uri);owner.uri=next;setLoaded({key,uri:next});}
      else releaseNativeClinicalFile(next);
    }catch(cause){if(owner.active&&version===owner.version)setFailure({key,text:clinicalFileError(cause)});}
    finally{owner.locked=false;if(owner.active)setOperation({key,busy:false});}
  };
  const action=async(which:'open'|'save'|'share')=>{
    const owner=scope.current;if(!owner?.active||owner.key!==key||owner.locked||!uri)return;
    owner.locked=true;setOperation({key,busy:true});setFailure({key,text:''});setFeedback({key,text:''});
    try{
      if(which==='open')await openNativeClinicalFile(uri,record.mime,record.original_name);
      else if(which==='share')await shareNativeClinicalFile(uri,record.mime,record.original_name);
      else if(await saveNativeClinicalFile(uri,record.mime,record.original_name)&&owner.active)setFeedback({key,text:'Copia guardada en la carpeta elegida.'});
    }catch(cause){if(owner.active)setFailure({key,text:clinicalFileError(cause)});}
    finally{owner.locked=false;if(owner.active)setOperation({key,busy:false});}
  };
  const imageError=()=>setFailure({key,text:'No se pudo mostrar la imagen. Puedes guardar una copia para revisarla.'});
  return <View style={ts(s.container)}>
    {!uri&&<Pressable accessibilityRole="button" accessibilityLabel={`Consultar ${record.original_name}`} disabled={busy} onPress={()=>void load()} style={({pressed})=>ts([s.load,pressed&&s.pressed])}>{busy?<ActivityIndicator size="small" color={tc(C.primary)}/>:<Ionicons name={image?'image-outline':'document-text-outline'} size={22} color={tc(C.primary)}/>}<Text style={ts(s.loadText)}>{busy?'Consultando archivo…':image?'Ver fotografía':'Consultar PDF'}</Text></Pressable>}
    {!!uri&&image&&<Pressable accessibilityRole="button" accessibilityLabel={`Ampliar ${record.original_name}`} onPress={()=>setExpandedKey(key)} style={ts(s.thumbnail)}><Image source={{uri}} accessibilityLabel={record.original_name} contentFit="contain" cachePolicy="none" onError={imageError} style={StyleSheet.absoluteFill}/><View style={ts(s.expand)}><Ionicons name="expand-outline" size={17} color={tc(C.primary)}/></View></Pressable>}
    {!!uri&&<View style={s.actions}>{(!image?[{key:'open',label:'Abrir',icon:'open-outline'}]:[]).concat([{key:'save',label:'Guardar',icon:'download-outline'},{key:'share',label:'Compartir',icon:'share-outline'}]).map(item=><Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`${item.label} ${record.original_name}`} disabled={busy} onPress={()=>void action(item.key as 'open'|'save'|'share')} style={({pressed})=>ts([s.action,pressed&&s.pressed])}><Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={15} color={tc(C.primary)}/><Text style={ts(s.actionText)}>{item.label}</Text></Pressable>)}<Pressable accessibilityRole="button" accessibilityLabel="Cerrar archivo" disabled={busy} onPress={close} style={s.close}><Ionicons name="close" size={19} color={tc(C.muted)}/></Pressable></View>}
    {busy&&!!uri&&<ActivityIndicator size="small" color={tc(C.primary)}/>}{!!message&&<Text accessibilityLiveRegion="polite" style={ts(s.message)}>{message}</Text>}{!!error&&<Text accessibilityRole="alert" style={ts(s.error)}>{error}</Text>}
    <Modal visible={expandedKey===key&&!!uri} onRequestClose={()=>setExpandedKey(null)} animationType="fade"><View style={ts([s.viewer,{paddingTop:insets.top,paddingBottom:insets.bottom}])}><View style={s.viewerHeading}><Text numberOfLines={2} style={ts(s.title)}>{record.original_name}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar fotografía" onPress={()=>setExpandedKey(null)} style={s.close}><Ionicons name="close" size={24} color={tc(C.ink)}/></Pressable></View><Image source={{uri}} accessibilityLabel={record.original_name} contentFit="contain" cachePolicy="none" onError={imageError} style={s.fullImage}/></View></Modal>
  </View>;
}
const s=StyleSheet.create({container:{gap:10},load:{minHeight:60,padding:14,borderRadius:13,backgroundColor:C.pale,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:10},loadText:{fontSize:12,fontWeight:'600',color:C.primary},thumbnail:{height:180,borderRadius:14,overflow:'hidden',backgroundColor:C.canvas},expand:{position:'absolute',bottom:8,right:8,padding:8,borderRadius:10,backgroundColor:C.pale},actions:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6},action:{minHeight:44,paddingHorizontal:7,flexDirection:'row',alignItems:'center',gap:5},actionText:{fontSize:11,fontWeight:'600',color:C.primary},close:{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'},message:{fontSize:11,lineHeight:17,color:C.primary},error:{fontSize:11,lineHeight:17,color:'#BE123C'},pressed:{opacity:.65},viewer:{flex:1,backgroundColor:C.canvas},viewerHeading:{flexDirection:'row',alignItems:'center',padding:16,gap:12},title:{flex:1,minWidth:0,fontSize:13,lineHeight:19,color:C.ink},fullImage:{flex:1,width:'100%'}});
