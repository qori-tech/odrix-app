# Dashboard · fase 017

Después de la fase 016, ejecuta en Supabase → SQL Editor:

1. `supabase/migrations/202612030017_clinic_dashboard.sql`
2. `supabase/test-dashboard-isolation.sql`, completo, con dos cuentas registradas existentes.

Resultado esperado: `Clinic dashboard RLS tests passed: 24 checks. Fixture writes rolled back.` La prueba revierte sus registros de ejemplo y no crea cuentas ni envía mensajes. Esta migración añade una función de consulta; no modifica registros operativos. La migración y la prueba SQL requieren ejecución en tu proyecto: las pruebas locales no las sustituyen.

El dashboard, el gráfico semanal, la atención requerida, la actividad reciente y la exportación usan `get_clinic_dashboard`. La función ejecuta con los permisos del usuario (`SECURITY INVOKER`) y conserva las políticas RLS de cada tabla. Todas las consultas se limitan a la clínica seleccionada y no tienen el límite de 1000 filas de una descarga de PostgREST. Los contadores se calculan en PostgreSQL. No se devuelven documentos, teléfonos, notas clínicas, detalles de presupuestos ni importes de abonos.

## Definiciones

- **Citas hoy:** citas cuya fecha programada es hoy, sin canceladas; incluye completadas. La comparación usa el mismo criterio ayer.
- **Pendientes hoy:** citas de hoy con estado pendiente.
- **Pacientes:** todos los registros de la clínica; «nuevos este mes» usa su fecha de creación, sin registros futuros.
- **Canceladas hoy:** citas programadas para hoy que están canceladas, aunque la cancelación se haya registrado otro día.
- **Horas semanales:** suma de minutos de citas pendientes, confirmadas y completadas, sin canceladas, de lunes a domingo. Es duración programada, no tiempo clínico realmente trabajado. Puede superar 24 horas diarias al sumar profesionales distintos; el eje del gráfico se adapta.
- **Completadas:** citas completadas divididas por las citas sin cancelar del período. Sin citas, el porcentaje es cero y se indica que no hay registros.
- **Promedio diario:** total de horas dividido por siete días de calendario. La semana actual incluye citas futuras ya programadas.
- **Pacientes nuevos semanales:** registros creados durante la semana correspondiente, sin creaciones futuras.
- **Citas sin confirmar:** pendientes programadas para hoy o mañana.
- **Recordatorios por revisar:** recordatorios internos sin completar, con fecha de hoy o anterior. No presupone que todos sean seguimientos.
- **Presupuestos con saldo:** presupuestos aprobados cuyo total supera la suma de sus abonos. Cuenta presupuestos, no pacientes; no mezcla importes de monedas distintas ni presume vencimientos, porque no existe una fecha de vencimiento en el modelo actual.

«Hoy», los períodos y las creaciones por fecha se calculan en la zona horaria configurada de la clínica. El servidor devuelve fecha, zona y momento de consulta. La interfaz no usa el reloj del navegador para calcular esos indicadores.

## Visibilidad y actividad

Agenda habilita las métricas y eventos de citas; Pacientes habilita los totales y altas de pacientes. Los recordatorios requieren Pacientes y Tratamientos; los saldos y eventos de abonos requieren Pacientes y Pagos. Un dato sin permiso se devuelve como `null`, aparece como «—» y no se exporta. Cero significa que el módulo está autorizado y no tiene registros para ese indicador.

La actividad muestra los cuatro eventos visibles más recientes: revisiones auditadas de citas, altas de pacientes y abonos registrados. Los cambios de estado y las reprogramaciones de citas se identifican comparando versiones. No se inventan finalizaciones de tratamientos a partir de citas completadas. Los empates se ordenan por identificador de evento, sin usar el nombre como clave de la lista.

El resumen se actualiza al abrir el dashboard y con **Actualizar dashboard**. Los cambios hechos en otras pantallas aparecen al volver a Inicio. No hay actualización en tiempo real; se muestra la hora de la última consulta. Una lectura fallida conserva la última consulta confirmada con aviso y deshabilita la exportación. Si el servidor deniega el acceso a la clínica, se retira el resumen anterior. La campana muestra las alertas visibles del resumen y vuelve a consultarlo al abrirla; no envía avisos externos.

El CSV y la opción de compartir usan los indicadores autorizados de la consulta, su fecha, zona y momento de actualización. Incluyen ambas semanas y se identifican como datos de Supabase. La fecha de exportación usa UTC. Las alertas enlazan a Agenda o Pacientes para revisar sus registros.

Los envíos automáticos y la persistencia de preferencias de notificaciones siguen pendientes. Las estadísticas por miembro en Equipo siguen sin conectar; este cambio cubre el resumen de Inicio.

Validación local: 108 pruebas de modelos y regresión, TypeScript y ESLint de los archivos modificados. Navegador en contextos aislados con Auth/fetch simulados: indicadores y períodos, gráfico con más de 24 horas acumuladas, datos vacíos, permisos parciales y sin acceso, CSV sin métricas restringidas, exportación bloqueada tras fallo de lectura, retirada del resumen ante denegación, recuperación y actualización al volver desde Agenda. Sin errores de consola ni lecturas de datos reales; el CSV de prueba se interceptó sin descargar archivos. La prueba de aislamiento PostgreSQL queda pendiente de ejecución en Supabase.
