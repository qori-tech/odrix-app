import {getSupabase} from './supabase';
import {AVATAR_BUCKET,accountPayload,type StoredAccount} from './account-profile-model';
import {imageDataInfo} from './clinic-settings-model';
export async function getMyAccount(){const{data,error}=await getSupabase().rpc('get_my_account');if(error)throw error;return data as StoredAccount;}
export async function saveMyAccount(payload:ReturnType<typeof accountPayload>){const{data,error}=await getSupabase().rpc('save_my_account',payload);if(error)throw error;return data as StoredAccount;}
export async function downloadAccountAvatar(path:string){const{data,error}=await getSupabase().storage.from(AVATAR_BUCKET).download(path);if(error)throw error;return data;}
export async function uploadAccountAvatar(path:string,value:string){const info=imageDataInfo(value);const response=await fetch(value);if(!response.ok)throw new Error('Foto local no disponible.');const bytes=await response.arrayBuffer();if(bytes.byteLength!==info.bytes)throw new Error('El tamaño de la foto cambió.');const{error}=await getSupabase().storage.from(AVATAR_BUCKET).upload(path,bytes,{contentType:info.mime,upsert:false});if(error){try{const stored=await downloadAccountAvatar(path);if(stored.size!==info.bytes||stored.type!==info.mime)throw error;}catch{throw error;}}return path;}
