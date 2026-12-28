# Acceso con Google · fase 021

El CTA del login web inicia Google OAuth mediante Supabase Auth y PKCE. Esta fase no requiere SQL ni credenciales Google dentro del código. El proveedor real todavía necesita configuración en las consolas de Google y Supabase.

## 1. Crear el cliente en Google Cloud

1. Abre [Google Auth Platform](https://console.cloud.google.com/auth/overview) y selecciona o crea un proyecto.
2. Configura Branding con el nombre de la aplicación y los correos de contacto que pide Google.
3. Configura Audience. Si eliges External y la aplicación está en Testing, añade las cuentas con las que vas a probar en Test users.
4. En Data Access configura únicamente `openid`, `https://www.googleapis.com/auth/userinfo.email` y `https://www.googleapis.com/auth/userinfo.profile`.
5. En [Clients](https://console.cloud.google.com/auth/clients), crea un cliente OAuth de tipo **Web application**.
6. En **Authorized JavaScript origins** añade:

   `http://localhost:8081`

7. En **Authorized redirect URIs** añade el callback de Supabase:

   `https://rchsnarvshhcsskiktpx.supabase.co/auth/v1/callback`

8. Guarda el Client ID y el Client Secret para introducirlos directamente en el proveedor Google de Supabase. No los pegues en el chat, en `.env.local` ni en variables `EXPO_PUBLIC_*`.

El callback que se registra en Google termina en `/auth/v1/callback` y pertenece a Supabase, aunque la aplicación se ejecute en localhost. Comprueba que coincide con el callback mostrado por tu proyecto en el siguiente paso.

## 2. Activar Google en Supabase

1. Abre [Authentication → Sign In / Providers → Google](https://supabase.com/dashboard/project/rchsnarvshhcsskiktpx/auth/providers?provider=Google).
2. Activa el proveedor y copia el Client ID y el Client Secret del cliente web creado en Google. Guarda la configuración.
3. Mantén activa la comprobación de nonce para esta integración web; no se necesita desactivarla.
4. Abre [URL Configuration](https://supabase.com/dashboard/project/rchsnarvshhcsskiktpx/auth/url-configuration). Conserva las rutas anteriores de contraseña y correo. Añade en **Redirect URLs**:

   `http://localhost:8081/acceso-google`

5. **Site URL** sigue siendo `http://localhost:8081`.

Si usas otro puerto, cambia el origen local en Google y añade la ruta de retorno de ese origen en Supabase. En producción registra el dominio HTTPS real. El puerto 8082 se usó únicamente para las pruebas aisladas de desarrollo, sin acceder a Google real.

Referencias oficiales: [Google con Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google), [signInWithOAuth](https://supabase.com/docs/reference/javascript/auth-signinwithoauth), [vinculación de identidades](https://supabase.com/docs/guides/auth/auth-identity-linking).

## Comportamiento implementado

- El login conserva su diseño y usa el CTA existente. El mismo bloqueo impide dobles clics y entrar con contraseña mientras se prepara Google.
- Antes de salir del login se consulta la configuración pública de Auth con la clave publishable. Si Google está deshabilitado, aparece un aviso y el formulario vuelve a estar disponible. Los fallos de red permiten reintentar.
- El SDK genera el desafío y el verificador PKCE. Se pide seleccionar una cuenta de Google; no se solicita acceso offline, Calendar, Gmail ni otros permisos de negocio.
- La URL de autorización debe pertenecer al proyecto Supabase configurado, al proveedor Google y al callback fijo `/acceso-google`. No se acepta una URL de retorno tomada de la consulta del navegador.
- Recordarme se aplica antes de generar el verificador. Sin Recordarme, el verificador y la sesión quedan en la misma pestaña; con Recordarme se usa el almacenamiento persistente existente. Al volver mediante la caché de navegación del navegador se desbloquea el formulario.
- Supabase procesa el código de retorno y AuthProvider verifica el usuario antes de abrir el dashboard. Los errores y la cancelación muestran mensajes breves; no se muestra el detalle recibido del proveedor. Un código sin verificador no abre la clínica.
- El acceso a datos sigue dependiendo del ID autenticado, las membresías y RLS. Una cuenta Google nueva pasa por la selección o creación de clínica existente; no hereda información por su nombre o metadatos.
- Supabase administra la vinculación automática de identidades que cumplen sus reglas para un mismo correo. La aplicación no fusiona usuarios ni asigna roles. Con un correo diferente puede abrirse una cuenta distinta. La vinculación manual de otro correo y Google nativo quedan fuera de esta fase.

## Validación y prueba real pendiente

28 pruebas de autenticación y 114 de regresión aprobadas; TypeScript y ESLint de los archivos modificados. Las pruebas incluyen el SDK real generando PKCE con almacenamiento limitado a una pestaña. En navegador aislado: proveedor deshabilitado sin salir del login, doble clic con una sola consulta, redirección capturada y validada sin visitar Google, restauración del formulario desde navegación, intercambio simulado del código y llegada al dashboard con sesión solo en la pestaña, cancelación sin detalles internos y retorno sin verificador. No se crearon cuentas ni se usó Google real durante estas comprobaciones.

Después de configurar ambas consolas:

1. Cierra tu sesión local y pulsa Continuar con Google.
2. Usa una cuenta autorizada en Google para probar. Para comprobar la vinculación con una cuenta existente, utiliza su mismo correo verificado y revisa que conserva la clínica esperada.
3. Acepta el acceso, confirma que vuelves al dashboard, recarga y comprueba tu perfil y clínica.
4. Cierra sesión y prueba de nuevo sin Recordarme en la misma pestaña.
5. Cancela la selección de Google y comprueba que puedes volver al login.

Si aparece `redirect_uri_mismatch`, revisa el callback de Supabase registrado en Google; si el retorno no vuelve a localhost, revisa la ruta permitida y Site URL en Supabase. Un error 403 de Google puede indicar que la cuenta no está autorizada como usuario de prueba. No compartas enlaces que contengan códigos ni credenciales para diagnosticarlo.
