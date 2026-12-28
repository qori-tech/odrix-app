import * as Crypto from 'expo-crypto';
﻿import { Directory, File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { getPublicSupabaseConfig, getSupabase } from './supabase';
import { PHOTO_BUCKET } from './session-photo-model';
import { DOCUMENT_BUCKET } from './patient-document-model';
import { clinicalFileName, privateClinicalPath, privateClinicalSignedUrl, type PrivateClinicalRecord } from './clinical-file-model';
import { cacheNativePrivateFile, holdNativeClinicalFile, ownedNativeClinicalFile } from './native-clinical-cache';

export async function downloadNativeClinicalFile(record:PrivateClinicalRecord,kind:'photo'|'document',clinicId:string) {
  const path=privateClinicalPath(record,kind,clinicId);const bucket=kind==='photo'?PHOTO_BUCKET:DOCUMENT_BUCKET;
  const{data,error}=await getSupabase().storage.from(bucket).createSignedUrl(path,60);if(error)throw error;
  if(!data?.signedUrl)throw{code:'clinical_file_access'};
  const url=privateClinicalSignedUrl(data.signedUrl,getPublicSupabaseConfig().url,bucket,path);
  return cacheNativePrivateFile(url,record.original_name,record.mime,record.file_size);
}

export async function openNativeClinicalFile(uri:string,mime:string,name:string) {
  const file=ownedNativeClinicalFile(uri);const release=holdNativeClinicalFile(uri);
  try{if(!await File.canPreview(file,{mimeType:mime}))throw{code:'clinical_file_viewer'};await File.preview(file,{mimeType:mime,title:name});}finally{release();}
}
export async function shareNativeClinicalFile(uri:string,mime:string,name:string) {
  ownedNativeClinicalFile(uri);const release=holdNativeClinicalFile(uri);
  try{if(!await Sharing.isAvailableAsync())throw{code:'clinical_file_viewer'};await Sharing.shareAsync(uri,{mimeType:mime,UTI:mime==='application/pdf'?'com.adobe.pdf':'public.image',dialogTitle:forShare(name)});}finally{release();}
}
const forShare=(name:string)=>'Compartir '+name;
export async function saveNativeClinicalFile(uri:string,mime:string,name:string) {
  const source=ownedNativeClinicalFile(uri);const release=holdNativeClinicalFile(uri);
  try{
    let directory:Directory;
    try{directory=await Directory.pickDirectoryAsync();}catch(error){if(/cancel/i.test(String((error as{code?:string}).code??'')+String((error as{message?:string}).message??'')))return false;throw error;}
    const nameSafe=clinicalFileName(name,mime);let destination=new File(directory,nameSafe);
    if(destination.exists)destination=new File(directory,clinicalFileName(nameSafe.replace(/\.[^.]+$/,'').slice(0,60)+'-'+Crypto.randomUUID(),mime));
    source.copy(destination);return true;
  }finally{release();}
}
