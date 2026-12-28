import {useCallback,useEffect,useRef,useState} from 'react';
import {useAuth} from './auth-provider';
import {accountProfileForUser,DEFAULT_ACCOUNT_PROFILE,type AccountProfile} from './account-model';
import {accountFromRow,accountPayload,accountError,validateAccountData,type StoredAccount} from '@/lib/account-profile-model';
import {getMyAccount,saveMyAccount,downloadAccountAvatar,uploadAccountAvatar} from '@/lib/account-profile-repository';
import {imageDataInfo} from '@/lib/clinic-settings-model';
export function usePersistedAccount(){
 const{session}=useAuth();const userId=session?.user.id;
 const[stored,setStored]=useState<{row:StoredAccount;profile:AccountProfile;imageError:string}|null>(null);const[error,setError]=useState('');const[busy,setBusy]=useState(false);const current=stored?.row.id===userId?stored:null;
 const generation=useRef(0);const lock=useRef(false);const urls=useRef(new Set<string>());const uploads=useRef(new Map<string,string>());
 const resolve=useCallback(async(row:StoredAccount)=>{let photo:string|undefined;let imageError='';const created:string[]=[];if(row.avatar_path)try{const blob=await downloadAccountAvatar(row.avatar_path);if(typeof URL.createObjectURL!=='function')throw new Error('Vista no disponible.');photo=URL.createObjectURL(blob);created.push(photo);}catch{imageError='No se pudo cargar tu foto. Recarga para reintentar; su asociación se conserva.';}return{row,profile:accountFromRow(row,photo),imageError,created};},[]);
 const publish=useCallback((value:Awaited<ReturnType<typeof resolve>>)=>{urls.current.forEach(url=>URL.revokeObjectURL(url));urls.current.clear();value.created.forEach(url=>urls.current.add(url));setStored(value);setError('');},[]);
 useEffect(()=>{const version=++generation.current;uploads.current.clear();void getMyAccount().then(resolve).then(value=>{if(version===generation.current)publish(value);else value.created.forEach(url=>URL.revokeObjectURL(url));}).catch(failure=>{if(version===generation.current)setError(accountError(failure));});return()=>{generation.current+=1;};},[userId,resolve,publish]);
 useEffect(()=>{const managed=urls.current;return()=>{managed.forEach(url=>URL.revokeObjectURL(url));};},[]);
 const saveProfile=async(draft:AccountProfile)=>{if(lock.current||!current||error)throw new Error('Carga tu perfil antes de guardar.');const validation=validateAccountData(draft);if(validation)throw new Error(validation);if(draft.photo&&draft.photo!==current.profile.photo)imageDataInfo(draft.photo);lock.current=true;setBusy(true);const version=generation.current;
  try{let path=current.row.avatar_path;if(draft.photo!==current.profile.photo){if(!draft.photo)path=null;else{let target=uploads.current.get(draft.photo);if(!target){const unique=Array.from({length:32},()=>Math.floor(Math.random()*16).toString(16)).join('');target=`${userId}/${unique}.${imageDataInfo(draft.photo).extension}`;uploads.current.set(draft.photo,target);}path=await uploadAccountAvatar(target,draft.photo);}}const value=await resolve(await saveMyAccount(accountPayload(draft,current.row.account_revision,path)));if(version!==generation.current){value.created.forEach(url=>URL.revokeObjectURL(url));throw new Error('La sesión cambió.');}publish(value);uploads.current.clear();return value.profile;
  }catch(failure){throw new Error(accountError(failure));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}
 };
 const reloadProfile=async()=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');const version=generation.current;uploads.current.clear();try{const value=await resolve(await getMyAccount());if(version!==generation.current){value.created.forEach(url=>URL.revokeObjectURL(url));return;}publish(value);return value.profile;}catch(failure){if(version===generation.current)setError(accountError(failure));}finally{if(version===generation.current){lock.current=false;setBusy(false);}}};
 const profile=current?{...current.profile,email:session?.user.email??current.profile.email}:(session?accountProfileForUser(session.user):DEFAULT_ACCOUNT_PROFILE);
 return{profile,profileReady:!!current,profileLoading:!current&&!error,profileError:error,profileImageError:current?.imageError??'',profileSaving:busy,saveProfile,reloadProfile};
}
