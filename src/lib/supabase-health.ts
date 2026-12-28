import type { SupabaseConfig } from './supabase-config';

export type SupabaseConnectionCheck = { service: 'Datos (REST)' | 'Autenticación'; ok: boolean; detail: string };

/** A read-only probe, also usable before the project's first migration. */
export async function checkSupabaseConnection(config: SupabaseConfig, request: typeof fetch = fetch): Promise<SupabaseConnectionCheck[]> {
  const endpoints = [
    // The API root exposes OpenAPI metadata and can require a secret key.
    // A zero-row probe checks PostgREST without reading any clinical records.
    { service: 'Datos (REST)', path: '/rest/v1/__nego_connection_probe__?select=*&limit=0' },
    { service: 'Autenticación', path: '/auth/v1/settings' },
  ] as const;
  return Promise.all(endpoints.map(async ({ service, path }) => {
    try {
      const response = await request(`${config.url}${path}`, {
        method: 'GET',
        headers: { apikey: config.publishableKey },
        signal: AbortSignal.timeout(15000),
        redirect: 'error',
      });
      const body = await response.json();
      if (service === 'Datos (REST)' && response.status === 404 && body?.code === 'PGRST205') {
        return { service, ok: true, detail: 'API accesible; la tabla de prueba no existe, como se esperaba.' };
      }
      if (!response.ok) return { service, ok: false, detail: `HTTP ${response.status}. Revisa la clave pública, el proyecto y los permisos de su API.` };
      const valid = service === 'Datos (REST)' ? Array.isArray(body) && body.length === 0 : body !== null && typeof body === 'object' && !Array.isArray(body);
      return { service, ok: valid, detail: valid ? 'API accesible.' : 'La API devolvió una respuesta inesperada.' };
    } catch {
      return { service, ok: false, detail: 'No se pudo completar la consulta. Revisa la conexión de red y la Project URL.' };
    }
  }));
}
