# Mi cuenta · fase 018

La recuperación y el cambio de contraseña se añadieron después en [fase 019](CONTRASENAS-SUPABASE.md), mediante Supabase Auth.
El cambio de correo de acceso se añadió en [fase 020](CORREO-SUPABASE.md), separado del guardado del perfil y con confirmación por Auth.

Ejecuta en Supabase → SQL Editor, después de la fase 017:

1. `supabase/migrations/202612030018_account_profile.sql`
2. `supabase/test-account-isolation.sql`, completo, con dos cuentas registradas existentes.

Resultado esperado: `Account profile RLS tests passed: 23 checks. Profile changes rolled back.` Las modificaciones de perfil de la prueba se revierten; no se crean usuarios ni se suben archivos binarios desde el script. La migración y estas pruebas de PostgreSQL requieren ejecución en tu proyecto y no se sustituyen por las verificaciones locales.

Mi cuenta guarda nombre completo, teléfono de contacto, apariencia y cuatro preferencias personales de notificaciones en `profiles`. Es un perfil global por usuario, compartido entre sus clínicas. Se conserva al recargar o volver a iniciar sesión. El correo se consulta desde Auth y queda en modo de lectura: este formulario no cambia el correo de acceso, la contraseña ni los permisos. Las preferencias personales se guardan, pero no activan envíos de mensajes. Las preferencias de notificaciones de la clínica siguen pendientes de conexión.

El identificador se obtiene de la sesión en el servidor; el cliente no puede elegir otra cuenta. Se revocan las mutaciones directas de los campos de perfil para que las escrituras pasen por el RPC validado y su control de revisión. Las políticas de lectura de `profiles` siguen restringidas al propio usuario. Los roles de clínica no conceden acceso a los teléfonos o preferencias personales de otras cuentas. El nombre puede aparecer en las proyecciones ya autorizadas del equipo; la ficha profesional de cada clínica conserva su nombre y contacto propios, administrados en Equipo.

La primera lectura espera el perfil real antes de abrir la aplicación. Si no existe una fila, el servidor devuelve valores iniciales y revisión 0 sin escribirla; la primera edición crea la fila. Los perfiles ya creados conservan su nombre y teléfono. No se usan datos de Carla ni otra persona de demostración. Si falla la lectura inicial hay Reintentar perfil y Cerrar sesión. Una recarga posterior conserva la pantalla y la última consulta confirmada; bloquea el guardado mientras exista el error. **Descartar y recargar perfil** reemplaza el borrador solo cuando la lectura termina correctamente.

Los cambios simultáneos se detectan por revisión. Un reintento exacto tras perder la respuesta no duplica revisiones. Un cambio distinto sobre una versión antigua conserva el formulario y pide recargar. Durante el guardado se bloquean los controles. El nombre y la foto actualizados se reflejan en el menú de cuenta y el saludo; la apariencia se aplica después de confirmar el guardado. La apariencia se restaura al volver a entrar y se limpia al cerrar la sesión.

## Foto privada

El bucket `nego-account-avatars` es privado y admite PNG, JPG y WEBP de hasta 5 MB. Las rutas tienen el prefijo del usuario autenticado. Cada cuenta puede subir y descargar solo sus propios archivos. Las políticas restrictivas bloquean lecturas ajenas y modificaciones o borrado desde el cliente, incluso si otro bucket tiene políticas permisivas amplias. No se usan URLs públicas ni firmadas.

La foto se selecciona y previsualiza en web, y se sube solo al guardar. La base de datos conserva la ruta privada, nunca el contenido base64. Para visualizarla se descarga con la sesión y se crea un enlace local temporal, que se libera al cambiar de foto o cerrar el perfil. Los reintentos reutilizan la misma ruta para evitar duplicados. Si falla la descarga, se muestran iniciales y se conserva la asociación al guardar otros campos. Recarga la foto antes de quitarla si todavía no pudo visualizarse.

Quitar una foto elimina su asociación al perfil; los archivos anteriores o no asociados permanecen privados y requieren limpieza administrativa posterior. La foto personal no se publica al directorio de otras cuentas. El selector nativo y la aplicación de temas oscuros fuera de web siguen pendientes; los campos ordinarios del perfil usan el mismo servicio de guardado.

Validación local: 114 pruebas de modelos y regresión, seis de autenticación, TypeScript y ESLint de los archivos modificados. La prueba SQL y la entrega binaria real en Storage quedan pendientes de ejecución en el proyecto de Supabase.

Prueba de navegador con Auth, RPC y Storage simulados en contextos aislados: recarga del nombre, teléfono, preferencias, tema oscuro y foto privada; reintento de guardado con la misma ruta de archivo; conflicto entre pestañas con conservación del borrador; fallo de lectura con guardado bloqueado y recuperación sin salir de Mi cuenta; fallo de descarga de foto sin perder su asociación; eliminación de la asociación sin borrar archivos privados. También se comprobó el bloqueo inicial cuando no puede consultarse el perfil y su recuperación. No aparecieron errores en la consola. Estas comprobaciones no sustituyen las pruebas con cuentas autenticadas y Storage reales.
