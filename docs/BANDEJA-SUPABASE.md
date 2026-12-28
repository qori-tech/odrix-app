# Notificaciones internas · fase 023

Los recordatorios previos para el odontólogo se añadieron después en [fase 024](RECORDATORIOS-INTERNOS-SUPABASE.md), con activación separada de la tarea programada.

Requiere la migración 018 de Mi cuenta y la 019 de preferencias de la clínica. Si todavía no ejecutaste la 019, aplícala primero junto con su prueba de aislamiento.

Ejecuta en Supabase → SQL Editor, en este orden:

1. `supabase/migrations/202612040020_clinic_inbox.sql`
2. `supabase/test-inbox-isolation.sql`, completo, con dos cuentas registradas existentes en Auth.

Resultado esperado: `Clinic inbox RLS tests passed: 36 checks. Fixture and profile changes rolled back.` La prueba crea clínicas, roles, citas, pacientes y avisos temporales, y cambia temporalmente las preferencias personales de las dos cuentas para comprobar su efecto. Todos esos cambios se revierten al terminar; no se crean cuentas ni se envían mensajes externos. La migración y la prueba requieren ejecución en tu proyecto, todavía pendiente desde este entorno.

## Eventos de esta fase

La campana aparece en las cabeceras de escritorio y móvil. Su contador representa avisos personales sin leer, separado de las tareas pendientes del dashboard.

Se generan avisos dentro de la misma transacción que guarda:

- Una cita nueva en estado pendiente o confirmado.
- Una cancelación real de una cita.
- Un paciente nuevo.

Se incluyen los eventos realizados por el propio usuario si cumple las condiciones de recepción. No se reconstruye una bandeja para registros anteriores a la instalación. Editar una cita sin cancelarla, repetir un guardado o repetir una cancelación no crea avisos adicionales. La agenda exige crear primero una cita activa; completarla después conserva su aviso original y no genera otro.

Los triggers no hacen solicitudes HTTP: crean únicamente registros de la bandeja dentro de la base de datos. Los avisos previos al odontólogo corresponden a la fase 024. Correo, WhatsApp, resúmenes diarios y push siguen pendientes.

## Preferencias y permisos

La recepción depende de tres condiciones evaluadas al generar cada evento:

1. Configuración → Notificaciones: Nueva cita, Cita cancelada o Paciente nuevo habilitado para la clínica. Si todavía no hay una fila de preferencias, se usan los valores iniciales de la migración 019.
2. Mi cuenta: Cambios en la agenda para nuevas citas/cancelaciones, o Nuevos pacientes para pacientes nuevos.
3. El destinatario es propietario o miembro y tiene permiso vigente de Agenda o Pacientes, según el evento.

El propietario también respeta sus preferencias personales. Paciente nuevo está desactivado en los valores iniciales de la clínica y de Mi cuenta: activa ambas preferencias si quieres recibir ese evento. Recordatorios de citas de Mi cuenta se aplica al módulo de la fase 024; Actividad del equipo queda para el resumen futuro.

Los destinatarios se deduplican aunque el propietario también tenga membresía. La clave de evento, fuente, revisión y destinatario evita avisos duplicados ante reintentos. Los miembros nuevos no reciben de forma retroactiva eventos anteriores.

Una preferencia desactivada evita avisos futuros y conserva el historial existente. Los permisos y la membresía, en cambio, se comprueban también al leer o marcar. Si se revoca un permiso, sus avisos dejan de ser visibles; si se elimina la membresía, la bandeja de esa clínica queda inaccesible. Un propietario no puede leer ni marcar los avisos privados de otros miembros.

RLS protege la tabla `clinic_inbox`. No hay permisos de escritura directa para el cliente; los avisos los generan triggers privados y la lectura se marca mediante un RPC que obtiene al usuario de la sesión. La consulta de la bandeja aplica filtros explícitos de destinatario y permisos incluso cuando se ejecuta desde el RPC de marcado con privilegios de servidor.

La tabla guarda referencias, tipo de evento, revisión y fechas, sin copias de notas o datos clínicos. El panel consulta únicamente el nombre permitido del paciente y metadatos mínimos de la cita; no recibe notas, tratamientos, teléfonos, pagos ni motivos de cancelación. El nombre y la fecha de la fuente corresponden a su registro actual, no a una copia histórica. Los enlaces llevan a Agenda o Pacientes, donde se aplican sus permisos normales.

## Lectura y actualización

La bandeja devuelve hasta 50 avisos, prioriza los no leídos y conserva el contador completo. Marcar visibles como leídos envía únicamente los IDs que el usuario veía sin leer; no marca avisos nuevos que lleguen durante esa solicitud. Si hay más de 50 pendientes, los siguientes pasan a la lista al marcar los anteriores, de modo que siguen accesibles.

La fecha de lectura la asigna el servidor una sola vez. Reintentar tras perder una respuesta no cambia esa fecha ni crea otra lectura. Marcar una combinación de avisos propios y ajenos falla de forma atómica. Abrir la pantalla de una cita o paciente es una acción separada de marcar el aviso como leído.

La bandeja se actualiza al abrir, con Actualizar avisos, al volver a la aplicación y cada minuto mientras está visible/activa. Esta fase no usa WebSockets, notificaciones del navegador ni un proceso en segundo plano fuera de la aplicación. Las filas no se eliminan automáticamente al leerlas.

Los errores se muestran en el panel sin presentarlos como una bandeja vacía. Un error de acceso o de consulta oculta los datos anteriores hasta recuperar una lectura válida. Una respuesta de marcado perdida conserva el último estado confirmado y permite reintentar. Una migración ausente muestra el número 020 y no bloquea otras pantallas. El panel tiene scroll y altura limitada al espacio disponible.

## Validación

128 pruebas de modelos y regresión aprobadas, TypeScript y ESLint de los archivos modificados. La prueba SQL contiene 36 comprobaciones de generación, preferencias, deduplicación, lectura independiente, proyección mínima, marcado idempotente, rechazo de escrituras directas y lotes ajenos, revocación de permisos, aislamiento entre clínicas y cuentas, acceso anónimo, límite de 50 y acceso a avisos antiguos sin leer. Su ejecución real sigue pendiente.

En navegador aislado con Auth y RPC simulados: contador real del DTO, apertura desde escritorio, marcado único ante doble clic, respuesta perdida con reintento y fecha conservada, lectura persistente al recargar, marcado de visibles sin marcar un aviso nuevo concurrente, retirada de datos ante pérdida de acceso y panel dentro de una ventana de 682 × 422 sin desbordamiento horizontal. No se usaron cuentas ni eventos reales de tu proyecto durante estas pruebas.

Prueba después de aplicar el SQL: crea una cita, abre la campana y pulsa Actualizar avisos; marca el aviso, recarga y comprueba la lectura. Cancela esa cita y verifica el segundo aviso. Para probar pacientes, habilita primero las dos preferencias correspondientes. Comprueba además con otra cuenta que cada una conserva sus propias lecturas.
