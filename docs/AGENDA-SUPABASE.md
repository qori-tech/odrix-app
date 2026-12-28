# Agenda · fase 016

Ejecuta en el SQL Editor, después de la fase 015:

1. `supabase/migrations/202612030016_clinic_appointments.sql`
2. `supabase/test-appointments-isolation.sql`, completo, con dos cuentas registradas existentes.

Resultado esperado: `Clinic appointments RLS tests passed: 35 checks. Fixture writes rolled back.` La prueba no crea usuarios, no envía mensajes y revierte sus datos de ejemplo. La migración y las pruebas de PostgreSQL requieren ejecución en tu proyecto; no se han ejecutado desde el entorno local.

Las citas se crean, editan, reprograman, confirman, completan y cancelan en Supabase. La agenda inicia vacía; no se importan citas de demostración. Las consultas se paginan en bloques de 500 para evitar perder citas por el límite de respuesta de PostgREST. Usa **Recargar agenda** para actualizar la lectura; una lectura fallida bloquea las escrituras y no se sustituye por datos de ejemplo.

La cuenta debe tener el permiso real `agenda`, o ser propietaria de la clínica. RLS protege las citas y sus revisiones; el servidor comprueba cada operación y asigna al autor autenticado. Los operadores de agenda pueden seleccionar pacientes mediante un listado mínimo de identificadores y nombres, sin obtener documentos, contactos ni antecedentes clínicos por esta función. Para crear una cita hay que seleccionar un paciente registrado; se puede buscar por nombre. Los profesionales se seleccionan por UUID desde el directorio, con **Puede atender citas** activado. No se distingue a las personas solo por su nombre.

La fecha y la hora son locales de la clínica; cada cita conserva la zona horaria configurada. La interfaz identifica la zona y elimina la etiqueta fija GMT−4. No hay conversión automática a la zona del navegador ni envíos programados en esta fase. Las citas deben empezar y terminar el mismo día, dentro del horario configurado. Se admite finalizar a las 24:00. La duración debe ser 15, 30, 45, 60, 90 o 120 minutos.

Las escrituras se serializan por clínica junto con los cambios de horario, equipo y catálogo. El servidor impide cruces del mismo paciente o profesional, considerando el margen configurado entre citas del profesional. Dos recursos distintos pueden atender en paralelo. Las citas canceladas liberan su horario; las completadas siguen ocupando el intervalo histórico. El test SQL verifica estas reglas de forma secuencial; las pruebas reales con dos sesiones concurrentes quedan pendientes.

El servidor copia nombre, precio y moneda del servicio activo seleccionado; ignora precios y nombres de personas enviados por el navegador. Editar el catálogo después no cambia las copias de las citas anteriores. El mismo servicio puede conservarse aunque se haya desactivado; elegir otro requiere que esté activo y pertenezca a la clínica. Una atención personalizada guarda su motivo sin precio de catálogo. Estos precios de referencia no crean pagos ni presupuestos.

Las nuevas citas son pendientes o confirmadas. Las citas existentes pueden completarse. Las completadas y canceladas quedan cerradas a edición. La cancelación exige un motivo de 3 a 1000 caracteres y conserva el registro. Notas y cambios de estado de una cita que no cambia de intervalo pueden guardarse aunque posteriormente se haya cerrado ese horario; reprogramar sí exige el horario y el profesional vigentes. Las notas de agenda son indicaciones operativas, no sustituyen la evolución clínica.

Cada alta conserva un UUID durante los reintentos y cada modificación usa una revisión. Una respuesta perdida puede reintentarse sin duplicar la cita ni su historial. Las ediciones distintas sobre revisiones antiguas se rechazan conservando el formulario. Ante un conflicto, cierra el formulario y recarga la agenda. La auditoría se conserva en `clinic_appointment_versions`; no hay borrado desde el cliente.

Validación local: 100 pruebas de modelos y regresión, TypeScript y ESLint de los archivos modificados. Navegador en contextos aislados con Auth/fetch simulados: creación con respuesta perdida y reintento sin duplicación, reprogramación, rechazo de cruce por el servidor, cancelación con respuesta perdida, reutilización del horario, finalización con controles de edición bloqueados, persistencia tras recargar, conflicto de revisión conservando borrador, recuperación de lectura y cuenta sin permiso. Sin errores de consola ni escrituras remotas reales. El dashboard sigue usando indicadores y actividad de demostración; conectarlos será una fase posterior. Los avisos y envíos automáticos también siguen pendientes.
