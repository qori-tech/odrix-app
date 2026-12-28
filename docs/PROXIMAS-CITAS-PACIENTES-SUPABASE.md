# Próximas citas en Pacientes · fase 027

Corrige dos datos que seguían siendo genéricos después de conectar los módulos: «Sin confirmar» como próxima cita para todos los pacientes y «Profesional asignado» para otros miembros del equipo.

## Instalación

En Supabase → SQL Editor ejecuta:

1. `supabase/migrations/202612040024_patient_upcoming_appointments.sql`.
2. `supabase/test-patient-upcoming.sql`, como una sola sentencia completa. Requiere dos cuentas registradas existentes de Auth.

Resultado esperado: `Patient upcoming tests passed: 18 checks. Fixture changes rolled back.` Las pruebas insertan fuentes temporales como administrador y comprueban el RPC de lectura con roles autenticados; revierten todos los datos y sus avisos internos. No crean cuentas de Auth, trabajos Cron ni envíos externos. El usuario confirmó «listo» tras recibir ambos archivos; no se verificó el SQL remoto de forma independiente.

## Próxima cita

`get_patient_upcoming_appointments(uuid)` devuelve como máximo una cita por paciente: la pendiente o confirmada cuyo inicio futuro sea más cercano. Excluye canceladas, completadas y citas que ya empezaron. Usa el reloj de PostgreSQL y convierte fecha/hora con la zona horaria guardada en cada cita. Ordena por el instante real, con desempate por ID; no compara nombres ni textos de horas locales. Las zonas inválidas introducidas fuera de los flujos normales se omiten.

El RPC conserva RLS mediante `SECURITY INVOKER` y exige **Pacientes y Agenda**. Devuelve únicamente clínica, fecha de consulta e IDs, fecha, minuto, estado y zona de las citas. No incluye nombres, teléfonos, notas, tratamientos ni enlaces arbitrarios. No acepta una fecha, paciente o usuario seleccionados por el cliente. Los pacientes de otra clínica no participan.

La tarjeta Kanban y la ficha del paciente —también abierta desde Tratamientos— usan el mismo dato: `DD/MM/AAAA · HH:MM · Confirmada/Pendiente`. La hora es la que corresponde a la zona guardada en la cita.

- Consulta válida sin cita futura: **Sin próxima cita**.
- Sin permiso de Agenda: **Agenda restringida**; el cliente no consulta este RPC.
- Carga inicial o cambio de los datos fuente: **Consultando próxima cita…**.
- Consulta fallida: **Agenda no disponible**, con el error y una acción de reintento; no muestra un calendario vacío por error ni conserva la fecha anterior.

La consulta se actualiza cada minuto con la app visible/activa, al recuperar el foco y al cambiar los IDs de pacientes o las revisiones de las citas cargadas. Crear, editar, cancelar y completar citas desde la app provoca una nueva consulta. Las respuestas de contextos anteriores se descartan. Los cambios de otra sesión se consultan en el siguiente ciclo, al volver a la ventana o con el reintento; no usa Realtime.

## Profesional responsable

El nombre y las iniciales se resuelven mediante `assigned_user_id` contra el directorio real de Equipo. No se confunden personas con el mismo nombre, ni se toma automáticamente el odontólogo de la próxima cita como responsable del paciente. Sin asignación se muestra **Sin asignar**. Mientras se consulta el directorio o si falla, se muestra el estado correspondiente. Una referencia sin miembro visible muestra **Profesional no disponible**.

No se guardan ni duplican estos datos en la fila del paciente. La asignación existente y los RPC de escritura conservan su comportamiento.

## Validación

146 pruebas de modelos y regresión aprobadas, TypeScript y ESLint de los archivos modificados sin errores. Seis pruebas nuevas cubren vínculos por ID, fechas/horas/estados, ausencia frente a errores o restricciones, respuesta mínima, objetos independientes, responsables homónimos y errores sin diagnósticos privados.

La prueba SQL tiene 18 comprobaciones de ámbito/fecha del servidor, orden entre zonas horarias, pacientes homónimos, estados, fuentes clínicas excluidas de la respuesta, otras clínicas, cancelación, reprogramación, cambio de responsable, permisos individuales/combinados y revocados, acceso anónimo, SECURITY INVOKER, parámetros, finalización y conservación de filas fuente. Su ejecución fue confirmada por el usuario, sin inspección remota independiente.

Navegador con Auth/RPC simulados: misma cita/estado en tarjeta y ficha, nombre real de otro profesional por ID, paciente sin asignación/cita, retirada de la fecha tras 42501 y recuperación desde el reintento de la ficha. Al recargar una Agenda modificada se vuelve a consultar la proyección y se retira la cita que ya no existe. Con un rol de Pacientes sin Agenda se conservan los pacientes, se muestra «Agenda restringida» y no se llama al RPC de próximas citas. Sin errores de consola. No se escribieron datos reales ni se ejecutó SQL remoto durante estas pruebas.
