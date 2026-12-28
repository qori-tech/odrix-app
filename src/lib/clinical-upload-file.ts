/** Web keeps its existing blob reader and object-URL lifecycle. */
export async function readClinicalUploadBytes(uri: string): Promise<ArrayBuffer> {
  const response = await fetch(uri);
  if (!response.ok) throw new Error('Archivo local no disponible.');
  return response.arrayBuffer();
}
export function releaseClinicalUpload(uri: string) { URL.revokeObjectURL(uri); }
