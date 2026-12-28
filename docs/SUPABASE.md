# Supabase: conexión inicial

Proyecto: `rchsnarvshhcsskiktpx`.

## Configuración local

Las variables están en `.env.local`, excluido del control de versiones. Usa `.env.example` como plantilla en otros equipos:

```env
EXPO_PUBLIC_SUPABASE_URL=https://rchsnarvshhcsskiktpx.supabase.co
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<clave pública>
```

Obtén los valores en Supabase → Connect / API Keys. No uses la URL del dashboard como URL de la API ni claves secretas o `service_role` en la app. Reinicia Expo después de cambiar estas variables.

## Verificar

```sh
npm run supabase:check
npm run test:supabase
```

El verificador consulta las APIs REST y Auth con la clave pública. Para REST hace una consulta de cero filas a `__nego_connection_probe__`: si no existe, la respuesta PostgREST `PGRST205` confirma que la API está accesible. La tabla no se crea. No se consulta el esquema OpenAPI, que puede requerir una clave secreta. No imprime la clave, descarga registros clínicos ni realiza escrituras. Necesita Node 22.14 o posterior y acceso a Internet.

## Cliente compartido

```ts
import { getSupabase } from '@/lib/supabase';

const supabase = getSupabase();
```

El cliente se crea al solicitarlo y se reutiliza en el navegador o dispositivo. La web usa el adaptador de «Recordarme» (localStorage o sessionStorage); React Native usa AsyncStorage o memoria. El renderizado estático no persiste sesiones. El proveedor Auth gestiona el refresco según AppState en nativo.

## Alcance de este paso

El login, registro y cierre de sesión ya están conectados a Supabase; consulta [AUTENTICACION.md](./AUTENTICACION.md). El usuario confirmó la aplicación de la primera migración y su verificación estructural. La app carga, crea y selecciona clínicas mediante la sesión autenticada. Los registros clínicos siguen en memoria y falta verificar el aislamiento con cuentas distintas. Consulta [BASE-DE-DATOS.md](./BASE-DE-DATOS.md).

Referencias: [Supabase con Expo](https://supabase.com/docs/guides/getting-started/tutorials/with-expo-react-native), [claves de API](https://supabase.com/docs/guides/getting-started/api-keys).
