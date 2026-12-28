import {useCallback,useEffect,useRef,useState} from 'react';
import {useActiveClinic} from './clinic-access';
import {useAuth} from './auth-provider';
import type {ClinicSettings} from './clinic-settings';
import {WEEK_DAYS,imageDataInfo,validateSettingsData,settingsError,settingsPayload,type StoredClinicSettings} from '@/lib/clinic-settings-model';
import {getClinicSettings,saveClinicSettings,downloadBrandImage,uploadBrandImage} from '@/lib/clinic-settings-repository';
export function usePersistedClinicSettings(){
 const{clinic,roles,memberships}=useActiveClinic();const{session}=useAuth();const role=roles.find(r=>r.id===memberships.find(m=>m.user_id===session?.user.id)?.role_id);
 const canManageSettings=clinic.owner_id===session?.user.id||!!role?.permissions.includes('configuracion');
 const[storedSnapshot,setSnapshot]=useState<{row:StoredClinicSettings;settings:ClinicSettings;imageError:string}|null>(null);const[error,setError]=useState('');const[busy,setBusy]=useState(false);
 const snapshot=storedSnapshot?.row.id===clinic.id?storedSnapshot:null;
 const generation=useRef(0);const lock=useRef(false);const urls=useRef(new Set<string>());const uploads=useRef(new Map<string,string>());
 const resolve=useCallback(async(row:StoredClinicSettings)=>{const created:string[]=[];let imageError='';const image=async(path:string|null)=>{if(!path)return undefined;try{const blob=await downloadBrandImage(path);if(typeof URL.createObjectURL!=='function')throw new Error('Vista de imágenes no disponible.');const url=URL.createObjectURL(blob);created.push(url);return url;}catch{imageError='No se pudieron cargar las imágenes de la clínica. Puedes recargar para reintentar.';return undefined;}};const[logo,cover]=await Promise.all([image(row.logo_path),image(row.cover_path)]);return{row,settings:{name:row.name,phone:row.phone,address:row.address,schedule:row.schedule,duration:row.duration,buffer:row.buffer,logo,cover},imageError,created};},[]);
 const publish=useCallback((value:Awaited<ReturnType<typeof resolve>>)=>{urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();value.created.forEach(url=>urls.current.add(url));setSnapshot(value);setError('');},[]);
 useEffect(()=>{const version=++generation.current;uploads.current.clear();void getClinicSettings(clinic.id).then(resolve).then(value=>{if(version===generation.current)publish(value);else value.created.forEach(url=>URL.revokeObjectURL(url));}).catch(failure=>{if(version===generation.current)setError(settingsError(failure));});return()=>{generation.current+=1;};},[clinic.id,resolve,publish]);
 useEffect(()=>{const managed=urls.current;return()=>{managed.forEach(url=>URL.revokeObjectURL(url));};},[]);
 const saveSettings=async(draft:ClinicSettings)=>{
  if(!snapshot||error||lock.current||!canManageSettings)throw new Error('Carga la configuración y revisa tus permisos antes de guardar.');const validation=validateSettingsData(draft);if(validation)throw new Error(validation);
  for(const kind of ['logo','cover'] as const){if(draft[kind]&&draft[kind]!==snapshot.settings[kind])imageDataInfo(draft[kind]!);}
  lock.current=true;setBusy(true);const version=generation.current;
  try{const path=async(kind:'logo'|'cover')=>{if(draft[kind]===snapshot.settings[kind])return snapshot.row[`${kind}_path`];if(!draft[kind])return null;const value=draft[kind]!;const info=imageDataInfo(value);let target=uploads.current.get(value);if(!target){const unique=Array.from({length:32},()=>Math.floor(Math.random()*16).toString(16)).join('');target=`${clinic.id}/${session?.user.id}/${unique}.${info.extension}`;uploads.current.set(value,target);}return uploadBrandImage(target,value);};
   const logo=await path('logo');const cover=await path('cover');const row=await saveClinicSettings(settingsPayload(clinic.id,draft,snapshot.row.config_revision,logo,cover));const value=await resolve(row);if(version!==generation.current){value.created.forEach(url=>URL.revokeObjectURL(url));throw new Error('La sesión cambió. Recarga la configuración.');}publish(value);uploads.current.clear();return value.settings;
  }catch(failure){throw new Error(settingsError(failure));}
  finally{lock.current=false;if(version===generation.current)setBusy(false);}
 };
 const reloadSettings=async()=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');uploads.current.clear();const version=generation.current;try{const value=await resolve(await getClinicSettings(clinic.id));if(version!==generation.current){value.created.forEach(url=>URL.revokeObjectURL(url));return;}publish(value);return value.settings;}catch(failure){if(version===generation.current)setError(settingsError(failure));}finally{lock.current=false;if(version===generation.current)setBusy(false);}};
 return{settings:snapshot?.settings??{name:clinic.name,phone:clinic.phone,address:clinic.address,schedule:WEEK_DAYS.map(day=>({day,open:false,from:'09:00',to:'18:00'})),duration:30,buffer:0},settingsReady:!!snapshot,settingsLoading:!snapshot&&!error,settingsError:error,settingsImageError:snapshot?.imageError??'',settingsSaving:busy,canManageSettings,saveSettings,reloadSettings};
}
