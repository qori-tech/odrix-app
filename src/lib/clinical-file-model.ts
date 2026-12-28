/** Shared validation only: native byte reads additionally require a picker-owned cache entry. */
export function isClinicalUploadUri(uri: string) {
  if (uri.startsWith('blob:')) return true;
  try { const url = new URL(uri); return url.protocol === 'file:' && !url.hostname && url.pathname.startsWith('/') && url.pathname !== '/' && !url.search && !url.hash; } catch { return false; }
}
export const CLINICAL_MIMES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_CLINICAL_BYTES = 20 * 1024 * 1024;
export function clinicalMime(name: string, supplied?: string | null) {
  const mime = supplied?.toLowerCase().split(';')[0].trim();
  if (mime && mime !== 'application/octet-stream') return mime === 'image/jpg' ? 'image/jpeg' : mime;
  const extension = name.toLowerCase().split('.').pop();
  return ({ pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' } as Record<string,string>)[extension ?? ''] ?? '';
}
export function clinicalFileName(name: string | undefined | null, mime: string) {
  const extension = ({ 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Record<string,string>)[mime];
  if (!extension) throw { code: 'clinical_file_type' };
  const stem = (name ?? 'adjunto').split(/[\\/]/).pop()!.replace(/\.[^.]*$/, '').normalize('NFKC').replace(/[^\p{L}\p{N} _.-]/gu, '').replace(/^\.+/, '').trim().slice(0, 100) || 'adjunto';
  return `${stem}.${extension}`;
}
export function clinicalSignatureMatches(header: Uint8Array, mime: string) {
  if (mime === 'image/jpeg') return header[0] === 255 && header[1] === 216 && header[2] === 255;
  if (mime === 'image/png') return [137,80,78,71,13,10,26,10].every((n,i) => header[i] === n);
  if (mime === 'image/webp') return [82,73,70,70].every((n,i) => header[i] === n) && [87,69,66,80].every((n,i) => header[i+8] === n);
  if (mime === 'application/pdf') return header.some((_,index) => [37,80,68,70,45].every((value,offset) => header[index+offset] === value));
  return false;
}
export type PrivateClinicalRecord = { id: string; clinic_id: string; patient_id: string; session_id?: string; original_name: string; mime: string; file_size: number; object_path: string; state: string };
export function privateClinicalPath(record: PrivateClinicalRecord, kind: 'photo' | 'document', clinicId: string) {
  const uuid = /^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i;
  if (record.clinic_id !== clinicId || ![record.id,record.clinic_id,record.patient_id].every(id=>uuid.test(id)) || record.state !== 'ready' || !Number.isInteger(record.file_size) || record.file_size < 1 || record.file_size > MAX_CLINICAL_BYTES || !(CLINICAL_MIMES as readonly string[]).includes(record.mime) || (kind === 'photo' && !record.mime.startsWith('image/'))) throw { code: 'clinical_file_access' };
  const extension = clinicalFileName('adjunto',record.mime).split('.').pop();
  if (kind === 'photo' && !uuid.test(record.session_id ?? '')) throw { code: 'clinical_file_access' };
  const path = `${record.clinic_id}/${record.patient_id}/${kind === 'photo' ? record.session_id+'/' : ''}${record.id}.${extension}`;
  if (record.object_path !== path) throw { code: 'clinical_file_access' };
  return path;
}
export function clinicalFileError(error: unknown) {
  const code = (error as {code?:string})?.code;
  if (code === '42501' || code === 'clinical_file_access') return 'No tienes acceso a este archivo. Actualiza la ficha y revisa tus permisos.';
  if (code === 'clinical_file_type') return 'Usa PDF, JPG, PNG o WEBP. El contenido debe coincidir con el tipo de archivo.';
  if (code === 'clinical_file_size') return 'El archivo está vacío o supera los 20 MB permitidos.';
  if (code === 'clinical_file_missing') return 'El archivo temporal ya no está disponible. Vuelve a seleccionarlo o descargarlo.';
  if (code === 'clinical_file_viewer') return 'No hay una aplicación disponible para abrir este archivo. Prueba Compartir / Guardar.';
  return 'No se pudo consultar o preparar el archivo. Revisa la conexión y vuelve a intentarlo.';
}

export function privateClinicalSignedUrl(value:string,origin:string,bucket:string,path:string) {
  const url=new URL(value);
  if(url.origin!==new URL(origin).origin||url.username||url.password||url.hash||decodeURIComponent(url.pathname)!==`/storage/v1/object/sign/${bucket}/${path}`||!url.searchParams.get('token'))throw{code:'clinical_file_access'};
  return url.href;
}
