# Invitaciones de equipo · migración 025

## Qué está implementado

Equipo → Invitar miembro permite elegir **Invitar por correo** o **Vincular cuenta**. Vincular conserva el flujo anterior para cuentas ya registradas y confirmadas. Invitar guarda un acceso pendiente, envía el correo y muestra su estado. El destinatario define su contraseña y acepta antes de que se cree la membresía. Solo el propietario puede invitar o revocar invitaciones. Revocar una invitación no elimina a un miembro que ya la aceptó.

El servidor verifica el JWT con Auth, comprueba propietario y rol de la clínica en SQL, limita la creación a 30 invitaciones por clínica/día y reutiliza solicitudes idénticas. Un fallo de SMTP queda pendiente de reintento; no se muestra como correo enviado. Las cuentas existentes no se sobrescriben: el formulario cambia a Vincular cuenta, conserva los campos y pide confirmarlo con el rol elegido. El intento no enviado se revoca cuando es posible; si esa limpieza falla, puede revocarse desde el panel. El formulario se cierra después de vincular correctamente, sin tratar la cuenta existente como un fallo de envío.

## Activación en Supabase

1. Ejecutar completo `supabase/migrations/202612050025_team_invitations.sql` en SQL Editor.
2. Ejecutar completo `supabase/test-team-invitations.sql`. Requiere dos cuentas confirmadas y revierte sus fixtures. No envía correo.
3. En Edge Functions → Secrets, definir `APP_WEB_URL` como el origen exacto de la web, **sin barra final**. Por ahora: `http://localhost:8081`. `SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` son variables del entorno de Edge Functions. Nunca copiarlas a variables `EXPO_PUBLIC_*`.
4. Desplegar la función con CLI autenticada:

   ```powershell
   supabase functions deploy invite-team-member --project-ref rchsnarvshhcsskiktpx --no-verify-jwt
   ```

   La validación JWT del gateway se desactiva porque la función verifica explícitamente cada usuario con `auth.getUser(token)` antes de llamar a las operaciones administrativas. No eliminar esa verificación. Alternativamente desplegar `supabase/functions/invite-team-member/index.ts` y su importación compartida `supabase/functions/_shared/invite-handler.ts` desde el editor de Edge Functions.

5. Authentication → URL Configuration → Redirect URLs: añadir `http://localhost:8081/aceptar-invitacion**` (o la URL equivalente de producción).
6. La plantilla predeterminada **Invite user** ya está soportada: la ruta de aceptación reconoce exclusivamente el callback de invitación y Auth valida la sesión antes de mostrar el acceso. Si usas SMTP propio y deseas un enlace con hash de un solo uso, también puedes usar este HTML:

   ```html
   <a href="{{ .RedirectTo }}&amp;token_hash={{ .TokenHash }}&amp;type=invite">Aceptar invitación</a>
   ```

   La app mantiene PKCE para los demás accesos. Solo `/aceptar-invitacion` con un callback de tipo `invite` y ambos tokens admite el formato implícito del correo predeterminado; no requiere cambiar esa plantilla. La variante personalizada con `token_hash` se verifica con `verifyOtp({type:'invite'})` y elimina el hash de la URL tras verificarlo.
7. Configurar SMTP para enviar a destinatarios reales. El servicio de correo predeterminado de Supabase restringe destinatarios y volumen; un correo que no se envió debe permanecer como fallo, nunca como acceso confirmado.

Con localhost, el enlace funciona en el equipo que sirve la app. Para invitar a alguien en otro equipo, se necesita una URL accesible para esa persona y actualizar APP_WEB_URL, Redirect URLs y SMTP.

## Prueba de aceptación

- Propietario invita un correo de prueba nuevo con un rol limitado.
- Verificar que aparece pendiente y que aún no figura como miembro.
- Destinatario abre el correo, establece contraseña y acepta; aparece en Equipo al recargar y puede iniciar sesión con ella.
- Verificar que solo ve las secciones de su rol y la clínica asignada.
- Intentar abrir otra invitación con un correo distinto: acceso denegado.
- Revocar una invitación pendiente y comprobar que no se acepta. Repetir con una vencida.
- Reintentar un envío no crea otro miembro ni otra invitación. Si una cuenta ya existe, conservar contraseña y usar Vincular cuenta; revocar el intento pendiente.

## Verificación local

`npm run test:invitations` comprueba autorización del handler, origen, idempotencia de envío, destino fijo, resultados SMTP y fallos de persistencia con dependencias simuladas. No crea usuarios ni envía mensajes. SQL de aislamiento y entrega real requieren ejecutar los pasos anteriores en Supabase; no se han ejecutado remotamente desde este entorno.

Si una copia anterior de la prueba falla con `FAIL acceptance role`, volver a copiar el archivo SQL actualizado completo: la aceptación y la lectura de membresía deben ejecutarse en sentencias separadas. Mezclarlas en una condición `OR` no garantiza el orden de evaluación y la lectura con RLS puede usar la instantánea previa a la inserción. No requiere volver a aplicar la migración ni modificar permisos.

Fuentes: [Supabase inviteUserByEmail](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [autenticación de Edge Functions](https://supabase.com/docs/guides/functions/auth).

## Abrir una invitación en la app instalada

La función incluye ahora `clinic_invitation_id` en los metadatos del correo. Es el ID generado por SQL; no se utiliza como autorización ni concede acceso por sí mismo. La aceptación sigue verificando correo, clínica, estado, vencimiento y rol en el servidor.

Volver a desplegar `invite-team-member` con el comando anterior. Después, en Authentication → Email Templates → Invite user, conservar el botón web y añadir el botón móvil. Este bloque puede sustituir los enlaces de la plantilla:

```html
<p>Te han invitado a una clínica en Odrix.</p>
<p><a href="{{ .ConfirmationURL }}">Aceptar en la web</a></p>
{{ if .Data.clinic_invitation_id }}
<p><a href="negoapp://aceptar-invitacion?invitacion={{ .Data.clinic_invitation_id }}&amp;token_hash={{ .TokenHash }}&amp;type=invite">Abrir en la app</a></p>
{{ end }}
```

El botón móvil requiere una compilación propia instalada, no Expo Go. Elegir uno de los dos botones: ambos utilizan la misma invitación de un solo uso. Los correos anteriores no adquieren el nuevo botón; probar con una invitación nueva autorizada después del despliegue. No se ha enviado ninguna invitación durante la verificación local.

Conservar las URLs web. Añadir `negoapp://aceptar-invitacion**` a Redirect URLs para admitir también retornos móviles con el ID de la invitación. No cambiar APP_WEB_URL por un esquema móvil: sigue siendo la dirección de la web.
