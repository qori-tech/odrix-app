# Recordatorios internos de citas · fase 024

Esta fase añade el aviso previo de una cita a la campana del profesional asignado. Usa únicamente PostgreSQL y Supabase Cron; no requiere claves de correo ni envía mensajes a pacientes. Requiere la bandeja de la migración 020.

## Instalación

Ejecuta en Supabase → SQL Editor:

1. `supabase/migrations/202612040021_internal_appointment_reminders.sql`.
2. `supabase/test-internal-reminders.sql`, completo. Usa dos cuentas registradas existentes y un reloj simulado limitado a clínicas temporales.

Resultado esperado: `Internal reminder tests passed: 35 checks. Fixture and profile changes rolled back.` La prueba crea citas activas antes de completarlas y revierte todos sus cambios, incluidas las preferencias personales temporales. No crea usuarios ni trabajos Cron. La migración y la prueba aún requieren ejecución en tu proyecto.

Después de que la prueba termine correctamente:

3. En Supabase → [Integrations → Cron](https://supabase.com/dashboard/project/rchsnarvshhcsskiktpx/integrations/cron/overview), habilita `pg_cron` si aún no está activo.
4. Ejecuta `supabase/enable-internal-reminder-cron.sql`. Crea o actualiza un único trabajo llamado `nego-internal-appointment-reminders`, activo cada minuto. Este paso activa la generación real de avisos internos para las clínicas que la tengan habilitada.

La migración no instala ni activa ese trabajo por sí sola. La aplicación web tampoco ejecuta el generador: es una función privada disponible solo para administración y Cron. Los roles de cliente, anónimo y service_role no tienen permiso para invocarla. La tarea usa la hora del servidor y continúa aunque la aplicación esté cerrada.

Documentación oficial: [instalar Cron](https://supabase.com/docs/guides/cron/install), [programación y seguimiento de trabajos](https://supabase.com/docs/guides/cron/quickstart).

## Opciones necesarias

- Configuración → Notificaciones: activa **Aviso al odontólogo** y guarda la anticipación elegida: 48, 24, 4 o 1 hora.
- Mi cuenta del profesional: activa **Recordatorios de citas**.
- La cita debe estar pendiente o confirmada y asignada a ese profesional. Debe seguir siendo propietario/miembro con permiso de Agenda y estar habilitado para atender en Equipo.

El canal interno está desactivado en los valores iniciales de la clínica. El propietario no recibe los recordatorios de otros profesionales por ser administrador. Cambios en la agenda controla los avisos de creación/cancelación; Recordatorios de citas controla este nuevo aviso previo.

La validación de confirmaciones del paciente sigue vigente: si eliges 1 o 4 horas y mantienes Pedir confirmación activado, debes usar un plazo compatible o desactivar esa solicitud. Para una primera prueba sencilla puedes mantener 24 horas.

## Horarios y duplicados

El generador convierte la fecha y la hora local usando la zona horaria guardada en la cita, incluidos sus cambios de horario estacional. No usa la hora del navegador. Si encuentra una zona inválida introducida fuera del flujo normal, omite esa cita para que no interrumpa las demás.

Un aviso es elegible desde que entra en la anticipación configurada hasta antes del inicio de la cita. Si activas la tarea tarde o se retrasa una ejecución, puede recuperar un aviso pendiente mientras la cita siga siendo futura. No crea avisos para citas que ya empezaron, canceladas o completadas.

La clave de cita, destinatario e instante programado evita duplicados incluso si se edita una nota y cambia la revisión de la cita. Marcar el recordatorio como leído no provoca otro. Dos ejecuciones simultáneas se serializan mediante un bloqueo; se omiten clínicas o citas ocupadas por otras transacciones y se reintentan en el siguiente ciclo. El orden de bloqueo coincide con el de la agenda para evitar ciclos de espera.

Reprogramar fecha, hora o zona, cambiar paciente/profesional, cancelar o completar una cita retira sus recordatorios anteriores. Una cita reprogramada puede generar uno nuevo cuando vuelva a entrar en su ventana. Esa retirada solo afecta a recordatorios previos; los avisos ordinarios de creación y cancelación conservan su comportamiento anterior.

En la campana se muestra **Recordatorio de cita**, el paciente y la fecha/hora local de la cita. Abrirlo lleva a Agenda. La lectura sigue siendo personal, se conserva al recargar y respeta los permisos vigentes. Desactivar una preferencia afecta a los avisos futuros; la lectura de un aviso existente sigue protegida por la asignación y los permisos actuales.

## Comprobar y pausar

Con la tarea activa, crea una cita futura dentro de la anticipación elegida, asignada a tu cuenta de prueba, y espera el siguiente minuto. Abre la campana y pulsa Actualizar avisos. Puedes ver Nueva cita y Recordatorio de cita: son eventos diferentes.

Marca el recordatorio como leído, vuelve a actualizar y comprueba que no reaparece como pendiente. Reprograma o cancela la cita y verifica que el recordatorio anterior desaparece al actualizar.

Para revisar ejecuciones, abre el trabajo en Integrations → Cron → History. Para pausarlo, desactiva su interruptor Active; conserva las preferencias y la bandeja. También puedes ejecutar como administrador:

```sql
select cron.alter_job(job_id := jobid, active := false)
from cron.job
where jobname = 'nego-internal-appointment-reminders'
  and username = current_user;
```

Volver a ejecutar el archivo de activación actualiza el mismo trabajo y lo reactiva, sin crear otro con el mismo nombre.

## Validación

130 pruebas de modelos y regresión, TypeScript y ESLint de los archivos modificados. El navegador se comprobó con Auth/RPC simulados: tipo de aviso, contador, fecha y hora de la cita, marcado y conservación de la lectura. No se activó un Cron real ni se generaron recordatorios en tu proyecto durante estas pruebas.

La prueba SQL contiene 35 comprobaciones sobre ventanas de 1/4/24/48 horas, zonas horarias y horario estacional, preferencias, permisos, profesional asignado, deduplicación, lectura, cambios de nota, reprogramación, cancelación, finalización, reloj inválido, acceso de otras clínicas y restricción del generador a administración. Su ejecución real y la activación del trabajo siguen pendientes en Supabase.

Correo, WhatsApp y confirmaciones recibidas del paciente siguen pendientes. El resumen diario se implementa por separado en la [fase 025](./RESUMEN-DIARIO-SUPABASE.md), con la migración 022 y su propio trabajo Cron.
