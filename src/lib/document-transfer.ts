import type {DocumentUpload,StoredDocument} from './patient-document-model';
export type DocumentTransfer={reserve:()=>Promise<StoredDocument>;read:()=>Promise<ArrayBuffer>;upload:(row:StoredDocument,bytes:ArrayBuffer)=>Promise<{error:unknown|null}>;finalize:(id:string)=>Promise<StoredDocument>};
export async function transferDocument(file:DocumentUpload,operations:DocumentTransfer):Promise<StoredDocument>{
  const row=await operations.reserve();if(row.state==='ready')return row;
  const bytes=await operations.read();if(bytes.byteLength!==file.size)throw new Error('El tamaño del archivo cambió.');
  const result=await operations.upload(row,bytes);
  if(result.error){try{return await operations.finalize(row.id);}catch{throw result.error;}}
  return operations.finalize(row.id);
}
