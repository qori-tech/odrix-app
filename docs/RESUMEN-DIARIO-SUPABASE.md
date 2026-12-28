# Resumen diario de agenda · fase 025

Añade a la campana un resumen del día por clínica y destinatario. Requiere las migraciones 020 y 021. Es un aviso interno: no envía correo ni WhatsApp, y no contiene nombres de pacientes ni información clínica.

## Instalación

En Supabase → SQL Editor ejecuta, en este orden:

1. `supabase/migrations/202612040022_daily_agenda_summary.sql`.
2. `supabase/test-daily-summary.sql`, como una sola sentencia completa. Requiere dos cuentas registradas de Auth existentes. No crea usuarios.

Resultado esperado: `Daily summary tests passed: 30 checks. Fixture and profile changes rolled back.` Todos los registros y cambios temporales de preferencias se revierten. La prueba no crea trabajos Cron.

Después de que la prueba pase, habilita pg_cron en Supabase → Integrations → Cron si aún no está activo y ejecuta `supabase/enable-daily-summary-cron.sql`. Activa el trabajo `nego-daily-agenda-summary` cada cinco minutos. Volver a ejecutar ese archivo actualiza y reactiva el mismo trabajo, sin duplicarlo. La migración por sí sola no lo activa. Es independiente del trabajo de recordatorios previos de citas de la fase 024.

La función `private.generate_daily_agenda_summary` solo se ejecuta desde administración/Cron. No tienen permiso de ejecución los clientes authenticated, anon ni service_role. El reloj opcional de las pruebas se limita a las clínicas temporales; la tarea real usa el reloj del servidor.

## Preferencias y permisos

- Configuración → Notificaciones → Resumen diario debe estar habilitado. Su valor inicial es activado.
- Mi cuenta → Actividad del equipo debe estar habilitado para cada destinatario. Su valor inicial es activado.
- El destinatario debe ser propietario o miembro con permiso vigente de Agenda. No necesita estar habilitado para atender: recepción también puede recibir su resumen si tiene ese permiso.

El propietario que también figura como miembro recibe una sola copia. Cada persona conserva su propia lectura. Revocar Agenda o retirar la membresía oculta los resúmenes anteriores en las consultas y bloquea su marcado. Desactivar una preferencia afecta a la generación futura; no borra avisos existentes.

## Hora y contenido

El trabajo toma la fecha local de la zona horaria guardada en la clínica y el horario de apertura del día. En días cerrados y días sin citas no crea resúmenes. Empieza a ser elegible al abrir: con una ejecución cada cinco minutos, puede aparecer hasta cinco minutos después. Las zonas inválidas se omiten sin interrumpir otras clínicas.

Si se activa tarde, recupera el resumen del día local actual después de la apertura, incluso si ya cerró. No recupera días anteriores. Un miembro que se vuelve elegible durante el día puede recibir su primera copia en la siguiente ejecución.

El total incluye citas pendientes, confirmadas y completadas; excluye canceladas. Guarda los cuatro contadores y la fecha. Es una instantánea de la primera generación para cada destinatario: no se modifica cuando después se cambia una cita. Las personas habilitadas más tarde pueden recibir cifras más recientes. Abrir el aviso lleva a la vista Día de Agenda en la fecha del resumen, sin búsquedas ni filtros anteriores que oculten citas. Los controles de día/semana/mes y navegación siguen disponibles.

La clave clínica/destinatario/fecha evita duplicados después de reintentos o después de leer. El trabajo se serializa y bloquea primero la clínica, como los cambios de agenda y configuración. Las clínicas ocupadas se omiten y reintentan en el siguiente ciclo. Los avisos ordinarios y recordatorios previos conservan su comportamiento.

## Seguimiento y pausa

Revisa el trabajo y su historial en Integrations → Cron. Desactiva su interruptor Active para pausarlo. También puedes ejecutar como administrador:

```sql
select cron.alter_job(job_id := jobid, active := false)
from cron.job
where jobname = 'nego-daily-agenda-summary'
  and username = current_user;
```

Para probarlo en la app, guarda un horario abierto para hoy y una cita de hoy, habilita ambas preferencias y espera la siguiente ejecución después de la apertura. Abre la campana o pulsa Actualizar avisos. Marca el resumen como leído y recarga: debe conservar la lectura sin duplicarse.

## Validación

132 pruebas de modelos y regresión aprobadas; TypeScript y ESLint de los archivos modificados sin errores. Navegador con Auth/RPC simulados: fecha y contadores, marcado personal, conservación al recargar y panel en una ventana de 682 × 422 sin desbordamiento horizontal. No se escribieron avisos reales ni se activó Cron durante esas pruebas.

La prueba SQL preparada contiene 30 comprobaciones de apertura, zona horaria, conteos, días cerrados/vacíos, preferencias, deduplicación, lectura, instantáneas, permisos vigentes, aislamiento de cuentas/clínicas, devolución del RPC de marcado y restricción del generador. El usuario respondió «listo» tras recibir los pasos de migración, prueba y activación; no se verificó el proyecto remoto de forma independiente.

Revisión posterior: 135 pruebas de modelos aprobadas, TypeScript y ESLint sin errores. Con Auth/RPC simulados se comprobaron enlaces entre avisos de enero y febrero mientras Agenda seguía abierta, restablecimiento de filtros, selección de día desde Mes y navegación normal entre períodos. Abrir un aviso sigue siendo independiente de marcarlo leído. Las fechas imposibles, repetidas o fuera de 1900–2199 se descartan; las fechas civiles se construyen localmente sin convertirlas desde UTC. Esta revisión no requiere SQL adicional.

Documentación oficial: [instalar Cron](https://supabase.com/docs/guides/cron/install), [programar y supervisar trabajos](https://supabase.com/docs/guides/cron/quickstart).

Siguen pendientes los envíos externos por correo/WhatsApp y las confirmaciones recibidas del paciente; requieren configurar el proveedor correspondiente.
