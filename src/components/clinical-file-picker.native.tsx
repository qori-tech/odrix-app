import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File, Paths } from 'expo-file-system';
import { clinicalFileError, clinicalMime, CLINICAL_MIMES } from '@/lib/clinical-file-model';
import { releaseNativeClinicalFile, stageNativeClinicalFile } from '@/lib/native-clinical-cache';
import { openNativeClinicalFile, shareNativeClinicalFile } from '@/lib/native-clinical-file';
import { useNativeTheme } from './native-theme';
import { mobilePalette as C } from './mobile-ui';
import type { ClinicalUpload, PickerProps } from './clinical-file-picker';

export function ClinicalFilePicker({ onFiles, multiple = true, label = 'Adjuntar archivos', imagesOnly = false }: PickerProps) {
  const { themeStyle: ts, themeColor: tc } = useNativeTheme();
  const [busy,setBusy]=useState(false);const [error,setError]=useState('');const [settings,setSettings]=useState(false);
  const mounted=useRef(true);const locked=useRef(false);
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const select=async(source:'camera'|'gallery'|'files')=>{
    if(locked.current)return;locked.current=true;setBusy(true);setError('');setSettings(false);
    const staged:ClinicalUpload[]=[];let handedOff=false;let rejected=0;
    try{
      let assets:{uri:string;name?:string|null;mime?:string|null}[]=[];
      if(source==='files'){
        const result=await DocumentPicker.getDocumentAsync({type:imagesOnly?['image/jpeg','image/png','image/webp']:[...CLINICAL_MIMES],multiple,copyToCacheDirectory:true});
        if(result.canceled)return;assets=result.assets.map(item=>({uri:item.uri,name:item.name,mime:item.mimeType}));
      }else{
        if(source==='camera'){
          const permission=await ImagePicker.requestCameraPermissionsAsync();
          if(!permission.granted){if(mounted.current){setError('Permite el acceso a la cámara para tomar una fotografía.');setSettings(!permission.canAskAgain);}return;}
        }
        const result=source==='camera'?await ImagePicker.launchCameraAsync({mediaTypes:['images'],quality:1,exif:false,base64:false}):await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:multiple,selectionLimit:multiple?10:1,quality:1,exif:false,base64:false});
        if(result.canceled)return;assets=result.assets.map(item=>({uri:item.uri,name:item.fileName,mime:item.mimeType}));
      }
      if(assets.length>(multiple?10:1))rejected+=assets.length-(multiple?10:1);
      for(const asset of assets.slice(0,multiple?10:1)){
        if(!mounted.current)break;
        let generated='';
        try{
          let uri=asset.uri;if(!uri.startsWith('file://')&&!uri.startsWith('content://'))throw{code:'clinical_file_missing'};let mime=clinicalMime(asset.name??asset.uri,asset.mime);
          if(source!=='files'&&['image/heic','image/heif',''].includes(mime)){
            const context=ImageManipulator.manipulate(uri);const image=await context.renderAsync();
            try{const result=await image.saveAsync({format:SaveFormat.JPEG,compress:1});uri=result.uri;generated=uri;mime='image/jpeg';}finally{image.release();context.release();}
          }
          if(!(CLINICAL_MIMES as readonly string[]).includes(mime)||(imagesOnly&&!mime.startsWith('image/')))throw{code:'clinical_file_type'};
          staged.push(await stageNativeClinicalFile(uri,asset.name??'fotografia',mime));
        }catch(failure){rejected++;if(mounted.current)setError(clinicalFileError(failure));}
        finally{if(generated.startsWith(Paths.cache.uri)){try{const temporary=new File(generated);if(temporary.exists)temporary.delete();}catch{}}}
      }
      if(mounted.current&&staged.length){onFiles(staged);handedOff=true;}
      if(mounted.current&&rejected&&staged.length)setError(imagesOnly ? 'Algunas imágenes no se adjuntaron. Máximo 10 fotos de hasta 20 MB cada una.' : 'Algunos archivos no se adjuntaron. Máximo 10 archivos de hasta 20 MB cada uno.');
    }catch(failure){if(mounted.current)setError(clinicalFileError(failure));}
    finally{if(!handedOff)staged.forEach(file=>releaseNativeClinicalFile(file.url));locked.current=false;if(mounted.current)setBusy(false);}
  };
  return <View style={s.container}><Text style={ts(s.label)}>{label}</Text><View style={s.actions}>{([{key:'camera',label:'Cámara',icon:'camera-outline'},{key:'gallery',label:'Galería',icon:'images-outline'},...(!imagesOnly?[{key:'files',label:'Archivos',icon:'document-attach-outline'}]:[])] as const).map(item=><Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`${item.label}: ${label}`} accessibilityState={{disabled:busy,busy}} disabled={busy} onPress={()=>void select(item.key as 'camera'|'gallery'|'files')} style={({pressed})=>ts([s.button,pressed&&s.pressed,busy&&s.disabled])}><Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={18} color={tc(C.primary)}/><Text style={ts(s.buttonText)}>{item.label}</Text></Pressable>)}</View>{busy&&<View style={s.loading}><ActivityIndicator size="small" color={tc(C.primary)}/><Text accessibilityLiveRegion="polite" style={ts(s.hint)}>Preparando adjuntos…</Text></View>}{!!error&&<Text accessibilityRole="alert" style={ts(s.error)}>{error}</Text>}{settings&&<Pressable accessibilityRole="button" onPress={()=>void Linking.openSettings().catch(()=>setError('Abre los ajustes del teléfono y permite la cámara.'))} style={s.settings}><Text style={ts(s.buttonText)}>Abrir ajustes</Text></Pressable>}<Text style={ts(s.hint)}>{imagesOnly?'JPG, PNG o WEBP':'PDF, JPG, PNG o WEBP'} · Hasta 20 MB por archivo</Text></View>;
}
export function ClinicalFileActions({url,name}:{url:string;name:string}){
  const{themeStyle:ts}=useNativeTheme();const[error,setError]=useState('');
  const action=async(share:boolean)=>{setError('');try{if(share)await shareNativeClinicalFile(url,clinicalMime(name),name);else await openNativeClinicalFile(url,clinicalMime(name),name);}catch(failure){setError(clinicalFileError(failure));}};
  return <View><View style={s.actions}><Pressable accessibilityRole="button" onPress={()=>void action(false)} style={s.settings}><Text style={ts(s.buttonText)}>Abrir</Text></Pressable><Pressable accessibilityRole="button" onPress={()=>void action(true)} style={s.settings}><Text style={ts(s.buttonText)}>Compartir</Text></Pressable></View>{!!error&&<Text style={ts(s.error)}>{error}</Text>}</View>;
}
const s=StyleSheet.create({container:{gap:10},label:{fontSize:12,fontWeight:'600',color:C.ink},actions:{flexDirection:'row',flexWrap:'wrap',gap:8},button:{minHeight:46,paddingHorizontal:12,gap:7,flexDirection:'row',alignItems:'center',justifyContent:'center',borderRadius:12,backgroundColor:C.pale,borderWidth:1,borderColor:C.tintedBorder},buttonText:{fontSize:11,fontWeight:'600',color:C.primary},hint:{fontSize:10,lineHeight:16,color:C.muted},error:{fontSize:11,lineHeight:17,color:'#BE123C'},loading:{flexDirection:'row',gap:8,alignItems:'center'},settings:{minHeight:44,justifyContent:'center',paddingHorizontal:6},pressed:{opacity:.65},disabled:{opacity:.5}});
