# Google en Android e iOS

La app usa el proveedor Google existente de Supabase mediante el navegador del sistema. El callback de Google Cloud sigue siendo el HTTPS de Supabase; no se añade una clave secreta ni se solicita acceso a Gmail o Calendar.

## Retorno a la app

En Supabase → Authentication → URL Configuration → Redirect URLs, añadir exactamente:

`negoapp://acceso-google`

Conservar las URLs web y la Site URL actuales. El esquema `negoapp` ya está definido en app.json. Android usa el identificador `com.clev200.negoapp`.

Expo Go no admite este flujo de OAuth con esquema propio. Probar en una compilación Android instalada (APK) o una compilación de desarrollo propia. El CTA informa de esta limitación en Expo Go; en la app instalada abre Google, permite cancelar y vuelve a Odrix.

## Implementación

- El SDK conserva el verificador PKCE en el almacenamiento de autenticación existente. El generador usa aleatoriedad segura de Expo Crypto; el enlace que se abre exige S256. Si el SDK genera su alternativa plain por falta de WebCrypto, se transforma a SHA-256 antes de abrir el navegador.
- Solo se acepta el endpoint de autorización del proyecto Supabase, proveedor Google y callback fijo. El retorno usa un código; se rechazan rutas ajenas, fragmentos con tokens y valores duplicados.
- El retorno del navegador y la pantalla de deep link comparten la misma operación para evitar intercambiar el código dos veces. La pantalla también procesa un retorno después de reiniciar la app, si se conserva el verificador.
- AuthProvider verifica el usuario antes de mostrar los datos. Las membresías y RLS siguen controlando el acceso a la clínica. Se limpia el estado previo de recuperación al completar este flujo normal de acceso.
- Recordarme conserva su comportamiento. Sin persistencia, cerrar por completo el proceso durante Google puede perder el verificador y exigir reiniciar el acceso.
- El flujo web conserva su callback y comportamiento.

## Compilación de prueba

Proyecto Expo: https://expo.dev/accounts/clev200/projects/nego-app

El perfil `preview` de eas.json genera un APK interno con las dos variables públicas de Supabase configuradas en el entorno preview de EAS. Los archivos de entorno locales y QA se excluyen del archivo de compilación mediante .easignore.

`eas build --platform android --profile preview`

## Verificación

16 pruebas locales con SDK real y respuestas simuladas: OAuth web, S256, retorno fijo, cancelación, entradas no válidas y deduplicación. TypeScript y ESLint correctos. Falta verificar en el teléfono la autorización Google, retorno a la app y persistencia de sesión; estas pruebas locales no sustituyen la prueba real.

Referencias: https://docs.expo.dev/guides/authentication/ y https://supabase.com/docs/guides/auth/native-mobile-deep-linking
