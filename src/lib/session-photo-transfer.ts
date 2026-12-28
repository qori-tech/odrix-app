import type {PhotoUpload,SessionPhoto} from './session-photo-model';
export type PhotoTransfer={reserve:()=>Promise<SessionPhoto>;read:()=>Promise<ArrayBuffer>;upload:(photo:SessionPhoto,bytes:ArrayBuffer)=>Promise<{error:unknown|null}>;finalize:(id:string)=>Promise<SessionPhoto>};
/** Storage and PostgreSQL are separate systems: retain the reservation for retries. */
export async function transferSessionPhoto(photo:PhotoUpload,operations:PhotoTransfer):Promise<SessionPhoto>{
  const reserved=await operations.reserve();if(reserved.state==='ready')return reserved;
  const bytes=await operations.read();if(bytes.byteLength!==photo.size)throw new Error('El tamaño del archivo cambió.');
  const result=await operations.upload(reserved,bytes);
  if(result.error){try{return await operations.finalize(reserved.id);}catch{throw result.error;}}
  return operations.finalize(reserved.id);
}
