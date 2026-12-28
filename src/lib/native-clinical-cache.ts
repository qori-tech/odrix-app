import { createClinicalFileLease } from './clinical-file-lease';
import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { clinicalFileName, clinicalSignatureMatches, MAX_CLINICAL_BYTES } from './clinical-file-model';
import type { ClinicalUpload } from '@/components/clinical-file-picker';

const root = new Directory(Paths.cache, 'nego-clinical-files');
let initialized = false;
const owned = new Map<string,{file:File;lease:ReturnType<typeof createClinicalFileLease>}>();
function directory() {
  // This fixed, app-private root contains only temporary files created by this module.
  if (!initialized) { if(root.exists)root.delete(); root.create({intermediates:true}); initialized=true; }
  const target = new Directory(root,Crypto.randomUUID()); target.create(); return target;
}
function remember(file:File, folder:Directory) {
  const uri=file.uri;
  const lease=createClinicalFileLease(()=>{owned.delete(uri);try{if(folder.exists)folder.delete();}catch{/* Retried on the next process start. */}});
  owned.set(uri,{file,lease});return uri;
}
export function releaseNativeClinicalFile(uri:string) { owned.get(uri)?.lease.release(); }
export function holdNativeClinicalFile(uri:string) { const entry=owned.get(uri);if(!entry)throw{code:'clinical_file_missing'};return entry.lease.hold(); }
export function ownedNativeClinicalFile(uri:string) { const entry=owned.get(uri);if(!entry?.file.exists)throw{code:'clinical_file_missing'};return entry.file; }
export async function assertClinicalBytes(file:File,mime:string,size?:number) {
  if(!Number.isInteger(file.size)||file.size<1||file.size>MAX_CLINICAL_BYTES)throw{code:'clinical_file_size'};
  if(size!==undefined&&file.size!==size)throw{code:'clinical_file_missing'};
  const handle=file.open();try{if(!clinicalSignatureMatches(await handle.readBytes(1024),mime))throw{code:'clinical_file_type'};}finally{handle.close();}
}
export async function stageNativeClinicalFile(source:string,name:string,mime:string):Promise<ClinicalUpload> {
  if(!source.startsWith('file://')&&!source.startsWith('content://'))throw{code:'clinical_file_missing'};
  const filename=clinicalFileName(name,mime);const folder=directory();const target=new File(folder,filename);
  try{
    const original=new File(source);
    if(original.size>MAX_CLINICAL_BYTES)throw{code:'clinical_file_size'};
    if(source.startsWith(Paths.cache.uri)&&/\/(ImagePicker|DocumentPicker|ImageManipulator)\//i.test(source))original.move(target);else original.copy(target);
    await assertClinicalBytes(target,mime);
    return{name:target.name,mime,size:target.size,url:remember(target,folder)};
  }catch(error){try{if(folder.exists)folder.delete();}catch{}throw error;}
}
export async function cacheNativePrivateFile(url:string,name:string,mime:string,size:number) {
  const filename=clinicalFileName(name,mime);const folder=directory();const file=new File(folder,filename);
  try{await File.downloadFileAsync(url,file);await assertClinicalBytes(file,mime,size);return remember(file,folder);}
  catch(error){try{if(folder.exists)folder.delete();}catch{}throw error;}
}
