# Estadísticas del equipo · fase 026

Conecta los contadores de las tarjetas y del perfil del miembro a los datos guardados en Supabase. WhatsApp continúa aplazado por indicación del usuario.

## Instalación

En Supabase → SQL Editor ejecuta en este orden:

1. `supabase/migrations/202612040023_clinic_team_metrics.sql`.
2. `supabase/test-team-metrics.sql`, completo como una sola sentencia. Requiere dos cuentas registradas de Auth ya existentes.

Resultado esperado: `Team metrics tests passed: 18 checks. Fixture changes rolled back.` La prueba inserta datos fuente temporales como administrador SQL para comprobar el RPC de lectura. No prueba los flujos de creación de citas/pacientes; estos conservan sus pruebas anteriores. Revierte clínicas, membresías, pacientes, citas, avisos y cualquier cambio temporal. No crea cuentas de Auth ni envía mensajes.

No requiere trabajo Cron, secretos ni activación adicional. El usuario respondió «listo» después de recibir la migración y su prueba; no se verificó el proyecto remoto de forma independiente.

## Definiciones

- **Pacientes asignados:** número de pacientes cuyo `assigned_user_id` coincide con el miembro dentro de la clínica. Incluye las tres etapas de atención. No se infiere la asignación a partir de citas ni de nombres. Los pacientes sin asignación no se atribuyen a ningún miembro.
- **Citas hoy:** número de citas asignadas a ese profesional para la fecha local actual de la clínica. Incluye pendientes, confirmadas y completadas; excluye canceladas, días anteriores y días futuros. Varias citas del mismo paciente se cuentan individualmente.
- La disponibilidad manual y «Puede atender citas» no borran las citas existentes del conteo. Cambiar la persona responsable de un paciente actualiza su contador sin cambiar el profesional de sus citas previas.

Los contadores se calculan sobre las tablas actuales, sin acumular valores en el directorio ni duplicar pacientes por combinar tablas. Se usan los índices existentes. La fecha y zona que aparecen en Equipo vienen del servidor; no dependen del reloj del navegador.

## Permisos

`get_clinic_team_metrics(uuid)` es un RPC de solo lectura, `SECURITY INVOKER`, con `search_path` vacío. Verifica la sesión y la pertenencia a la clínica, conserva RLS y recibe únicamente el identificador de la clínica. No acepta un usuario destinatario, fecha arbitraria, contadores ni actor enviados por el cliente.

Todos los miembros pueden consultar el directorio. Para ver pacientes asignados requieren **Pacientes**; para ver citas requieren **Agenda**. El permiso **Equipo** por sí solo permite gestionar el directorio, pero no concede esas estadísticas. El propietario conserva su acceso habitual. Las métricas no autorizadas se devuelven como `null` y se muestran «—»; un cero autorizado se muestra `0`.

La respuesta contiene IDs de miembros y agregados, sin nombres de pacientes, teléfonos, notas clínicas, tratamientos ni importes. No devuelve registros de otras clínicas. Si se retira un permiso, la siguiente consulta aplica el cambio también a las estadísticas del perfil que esté abierto.

## Pantalla y actualización

Se consulta al entrar o regresar a Equipo, al guardar un miembro, al recuperar el foco de la ventana/aplicación y cada minuto mientras la pantalla está enfocada y la aplicación visible/activa. **Recargar equipo** actualiza tanto el directorio como las estadísticas. Los números de tarjetas y del perfil usan la misma respuesta, vinculada al usuario y clínica activos; se descartan resultados de consultas que terminaron después de abandonar ese contexto.

Una consulta fallida elimina los contadores anteriores y muestra el error, sin convertirlo en ceros. La falta de la migración muestra específicamente **023** y no impide consultar/editar el directorio si su conexión sigue disponible. Los cambios de nombre/especialidad/estado siguen usando los RPC existentes del directorio. Las estadísticas son una consulta separada y no se guardan como parte de editar un miembro.

## Validación

140 pruebas de modelos y regresión aprobadas; TypeScript y ESLint de los archivos modificados sin errores. Las cinco pruebas nuevas validan contrato, vínculo con la clínica, aislamiento de objetos, contadores enteros, fechas reales, IDs únicos, ceros/nulls, permisos y errores sin diagnósticos privados.

Prueba SQL preparada con 18 comprobaciones: propietario, asignación y etapas, pacientes sin asignar, canceladas y otros días, múltiples citas del mismo paciente, respuesta mínima, miembro sin ficha del directorio, clínica vacía, otras clínicas, entrada nula, permisos individuales/combinados, revocación, reasignación, disponibilidad, zona horaria diferente de UTC, acceso anónimo, SECURITY INVOKER, parámetros y zona inválida. Su ejecución real en Supabase está pendiente.

Navegador con Auth/RPC simulados: contadores distintos por miembro, ceros reales, altura uniforme de tarjetas, actualización de tarjeta y perfil abierto desde una respuesta nueva, permisos parciales, retirada de cifras tras un error 42501, aviso de migración 023 con directorio utilizable, recuperación y doble clic con una sola consulta. Ventana de 760 × 700 sin desbordamiento horizontal y sin errores de consola. No se usaron datos reales ni se ejecutó la migración en el proyecto remoto.
