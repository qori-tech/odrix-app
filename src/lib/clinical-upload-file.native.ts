import { ownedNativeClinicalFile, releaseNativeClinicalFile } from './native-clinical-cache';
export async function readClinicalUploadBytes(uri:string):Promise<ArrayBuffer>{return ownedNativeClinicalFile(uri).arrayBuffer();}
export const releaseClinicalUpload=releaseNativeClinicalFile;
