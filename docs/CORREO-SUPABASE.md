# Correo de acceso · fase 020

El cambio de correo usa Supabase Auth. No requiere SQL, tablas nuevas ni cambios en los permisos de clínica.

## Configuración para localhost

En Supabase → Authentication → URL Configuration conserva la URL de recuperación y añade a Redirect URLs:

`http://localhost:8081/confirmar-correo`

Site URL sigue siendo `http://localhost:8081`. Si ejecutas la aplicación en otro puerto, autoriza ese origen y su ruta `/confirmar-correo`. En producción usa el dominio HTTPS real.

En Authentication → Sign In / Providers → Email revisa que estén activados **Confirm email** y **Secure email change**. La confirmación se aplica en el servidor: la aplicación no puede forzar estas opciones. Con Secure email change se solicitan confirmaciones en el correo actual y en el nuevo. Si solo completas una, el cambio puede seguir pendiente. No desactives esa opción para saltarte un buzón.

En Email Templates conserva el enlace `{{ .ConfirmationURL }}` para Change email address. La entrega real depende de las opciones SMTP y los límites del proyecto. Referencias oficiales: [updateUser](https://supabase.com/docs/reference/javascript/auth-updateuser), [reenvío](https://supabase.com/docs/reference/javascript/auth-resend), [plantillas](https://supabase.com/docs/guides/auth/auth-email-templates), [confirmaciones del cambio seguro](https://supabase.com/docs/guides/auth/auth-hooks/send-email-hook#email-change-behavior-and-token-hash-mapping).

## Uso

Mi cuenta → Cambiar correo de acceso abre `/cambiar-correo`. El correo mostrado en el formulario del perfil sigue siendo de solo lectura. Guardar ficha no cambia el correo de acceso.

El formulario consulta la cuenta autenticada en Auth antes de solicitar el cambio. Valida el nuevo correo, impide reutilizar el actual y envía únicamente el correo a `updateUser`, con una URL de retorno fija. No cambia el identificador, los roles, la clínica ni el correo profesional del directorio de Equipo.

Una solicitud aceptada no se presenta como un cambio confirmado: se consulta de nuevo Auth y se distinguen el correo actual (`email`) y el pendiente (`new_email`). La espera de 60 segundos entre envíos se recupera de la fecha del servidor al recargar; el servidor aplica además sus propios límites. El reenvío obtiene el destino pendiente desde Auth, nunca desde el borrador. Comprobar estado permite recuperar el resultado después de abrir un correo en otra pestaña o de perder la respuesta.

Los enlaces vuelven a `/confirmar-correo`. El SDK procesa PKCE y la pantalla vuelve a consultar Auth. Si aún hay un correo pendiente, explica que faltan confirmaciones. Si ya no lo hay, muestra el correo de acceso actual sin inferir que cambió a partir de parámetros de la URL. Un enlace vencido muestra un aviso y no provoca escrituras. Sin sesión, permite ir al login para consultar la cuenta; no afirma que el cambio se haya completado.

Abre los enlaces en el mismo navegador y origen donde solicitaste el cambio. Si usas una sesión limitada a la pestaña, utiliza esa pestaña para conservar el verificador PKCE. Un nuevo envío puede sustituir enlaces anteriores; utiliza los más recientes de cada buzón.

El correo confirmado se refleja en Mi cuenta y en el menú sin sustituir el borrador del nombre, teléfono o foto. La sesión consulta de nuevo Auth ante los eventos de autenticación para evitar restaurar un correo antiguo desde la caché de otra pestaña. Los errores de envío conservan el correo escrito y no muestran detalles internos ni confirman si otra persona posee una dirección.

En nativo, la solicitud usa el origen de `EXPO_PUBLIC_AUTH_WEB_URL`, igual que la recuperación de contraseña. El correo se completa en web. Los enlaces profundos nativos siguen pendientes.

## Validación

20 pruebas de autenticación, 114 de regresión, TypeScript y ESLint de los archivos modificados. En navegador aislado con SDK real y respuestas simuladas: solicitud única ante doble clic, correo anterior conservado mientras está pendiente, espera y solicitud pendiente tras recargar, reenvío al destino guardado, intercambio PKCE con correo confirmado, correo de Mi cuenta y menú actualizado, validación del correo actual, error con borrador conservado y enlace vencido sin sesión ni escrituras. No se enviaron correos reales ni se modificaron cuentas del proyecto durante estas pruebas.

Prueba pendiente con tu proyecto: solicita el cambio desde Mi cuenta usando dos buzones propios, completa las confirmaciones recibidas, pulsa Comprobar estado y comprueba que puedes iniciar sesión con el nuevo correo y la misma contraseña. No compartas enlaces de confirmación ni contraseñas en el chat.
