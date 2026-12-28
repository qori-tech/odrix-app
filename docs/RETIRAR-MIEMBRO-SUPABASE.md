# Retirar un miembro · migración 026

Equipo → Ver perfil → Retirar miembro → Confirmar retiro.

Solo el administrador **propietario** puede retirar a otro miembro, en consonancia con los permisos actuales para gestionar accesos. El permiso delegado `equipo` permite editar fichas, pero no retirar accesos. El propietario y la propia cuenta quedan protegidos en interfaz y RPC.

Se elimina únicamente la membresía de esa clínica. La cuenta Auth, otras clínicas, pacientes, sesiones, pagos y citas permanecen. La ficha del directorio se retira por cascada y queda una instantánea en `clinic_access_events` con quién lo retiró y cuándo. Las invitaciones pendientes al correo actual se revocan para que no restauren accidentalmente el acceso. Una invitación ya aceptada no vuelve a crear una membresía eliminada.

Las citas conservan el ID de cuenta y el nombre histórico del profesional. La migración cambia su clave foránea desde la membresía a la cuenta Auth; la creación/reprogramación sigue exigiendo un profesional del equipo mediante el RPC existente. Las citas futuras **no se cancelan ni reasignan automáticamente**: deben revisarse en Agenda. Los pacientes conservan la referencia histórica al profesional; si ya no está en el directorio, se pueden reasignar. Las siguientes consultas RLS/RPC del miembro retirado deniegan acceso; su sesión personal no se cierra y puede seguir usando otras clínicas.

## Activar

1. Aplicar primero la migración 025 de invitaciones.
2. Ejecutar completo `supabase/migrations/202612050026_remove_clinic_member.sql` en SQL Editor.
3. Ejecutar completo `supabase/test-remove-clinic-member.sql`. Requiere dos cuentas confirmadas, no envía correo y revierte todos sus fixtures.
4. Recargar Equipo antes de probar el retiro. La pantalla utiliza la fecha de creación y la revisión de acceso devueltas por la nueva versión de `list_clinic_team` para rechazar operaciones sobre accesos cambiados o recreados.

## Verificación

Pruebas locales: permisos de interfaz, payload con revisión/fecha exacta, mapeo del directorio y mensajes de error. SQL preparado para probar propietario protegido, administrador delegado sin permiso, otra clínica, revisión obsoleta, conservación de citas/pacientes/cuenta, revocación de invitaciones, auditoría única, repetición segura, RLS tras el retiro y rechazo de un retiro antiguo sobre una membresía recreada. Este SQL requiere ejecución remota por el usuario; no se ha ejecutado desde el entorno local.
