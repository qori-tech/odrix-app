# Contraseñas · fase 019

Esta fase usa Supabase Auth y no necesita una migración SQL. El cambio de correo se añadió después en [fase 020](CORREO-SUPABASE.md). La conexión de Google web se añadió en [fase 021](GOOGLE-SUPABASE.md), con configuración OAuth externa pendiente.

## Configuración del proyecto

En Supabase → Authentication → URL Configuration configura:

- Site URL: el origen real de la aplicación.
- Redirect URLs: añade el origen que uses seguido de `/restablecer-clave`. Por ejemplo, `http://localhost:8081/restablecer-clave` para ese puerto local y `https://tu-dominio/restablecer-clave` para producción. Si usas otro puerto, debe coincidir exactamente.

Mantén la plantilla de recuperación apuntando al enlace de confirmación de Supabase (`{{ .ConfirmationURL }}`). El SDK usa PKCE: solicita y abre el enlace en el mismo navegador y origen. Si tu sesión solo existe en una pestaña porque desmarcaste Recordarme, abre el enlace en esa misma pestaña; el verificador no se comparte con otras. Los enlaces de otro navegador, reutilizados o vencidos requieren una solicitud nueva.

El correo depende de la configuración y los límites de envío del proyecto. Configura SMTP propio para producción y verifica la entrega con una cuenta de prueba autorizada. No se enviaron correos reales durante la revisión local.

Referencias: [recuperación de contraseña](https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail), [actualización de contraseña](https://supabase.com/docs/reference/javascript/auth-updateuser), [URLs permitidas](https://supabase.com/docs/guides/auth/redirect-urls).

## Comportamiento

- Login → ¿Olvidaste tu contraseña? abre `/recuperar-clave`. Valida y normaliza el correo, envía el enlace y muestra un mensaje que no confirma si existe la cuenta. El botón espera 60 segundos antes de reenviar y bloquea dobles clics.
- `/restablecer-clave` espera una sesión de recuperación emitida por Auth. No acepta contraseñas con un enlace inválido ni con una sesión normal. El SDK intercambia el código; no guardamos códigos o contraseñas en tablas, logs ni almacenamiento de la aplicación.
- La sesión de recuperación dirige el login y las rutas de la clínica al formulario de nueva contraseña. Su marcador solo controla la navegación, está asociado al usuario y se elimina al guardar, iniciar sesión normalmente o cerrar sesión. Auth valida realmente la sesión y autoriza la actualización.
- Mi cuenta → Cambiar contraseña abre `/cambiar-clave`, fuera de los formularios de clínica. Solicita contraseña actual, nueva y confirmación. Envía `current_password` y `password` directamente a Auth; el requisito de contraseña actual también depende de las opciones de seguridad del servidor.
- La contraseña nueva admite entre 8 y 128 caracteres, sin recortar espacios; debe coincidir con la confirmación y, al cambiarla, ser distinta a la actual. Supabase puede exigir reglas adicionales.
- Si Auth exige reautenticación, se habilita Solicitar código y el campo de código; el valor se envía como `nonce`. Los errores conservan el formulario y se traducen sin mostrar mensajes internos.
- Tras guardar se vacían los campos y se muestra la confirmación. La sesión actual continúa; cancelar una recuperación cierra esa sesión local. No se afirma que se cierren las sesiones de otros dispositivos.

En nativo, el cambio de contraseña con sesión funciona con el mismo servicio. Para solicitar recuperación desde la aplicación nativa configura `EXPO_PUBLIC_AUTH_WEB_URL` con el origen web HTTPS (o localhost en desarrollo), reinicia Expo y autoriza su ruta de retorno. El correo se completa en web. Los enlaces profundos nativos no forman parte de esta fase.

## Validación

- 12 pruebas de autenticación, incluyendo validación, enlace fijo seguro, normalización, campos enviados, bloqueo previo de llamadas inválidas, propagación de errores y reautenticación.
- 114 pruebas de regresión de los modelos existentes.
- TypeScript y ESLint de los archivos modificados.
- Navegador aislado con el SDK real y respuestas Auth simuladas: solicitud única ante doble clic, mensaje genérico y espera de reenvío; intercambio PKCE hacia el formulario de recuperación, también al regresar a la raíz; error con borrador conservado; código de reautenticación; guardado único y limpieza de campos/marcador; cambio normal con contraseña actual; enlace vencido sin escrituras; intento de entrar al dashboard tras recargar redirigido al formulario y cancelación con cierre de sesión. Sin errores de consola.

Pendiente en el proyecto real: autorizar las URLs, comprobar el correo recibido y abrir el enlace, guardar una contraseña nueva y verificar en otra sesión que la nueva funciona y la anterior falla. No compartas contraseñas ni enlaces de recuperación en el chat.
