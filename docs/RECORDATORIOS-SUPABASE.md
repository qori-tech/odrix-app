# Recordatorios del paciente

## Activar

1. Ejecutar completo `supabase/migrations/202612010008_patient_reminders.sql` en SQL Editor como postgres, después de las migraciones anteriores. No repetir una migración ya aplicada.
2. Ejecutar completo `supabase/test-reminder-isolation.sql`. Requiere dos cuentas existentes en Auth; no crea usuarios y revierte todos sus registros. Aviso esperado: `Reminder RLS tests passed: 15 checks`.
3. Recargar la app y abrir Pacientes → ficha → Recordatorios.

## Alcance

Tareas internas por paciente: título, fecha, tipo, notas y estado pendiente/completado. Crear, editar, completar y reabrir; sin eliminación ni envío de WhatsApp, correo, SMS o notificaciones push. No se conectan todavía al contador de demostración del dashboard.

La fecha inicial y la etiqueta Hoy/Vencido usan la zona horaria de la clínica. No hay horas ni cambios de día por conversión UTC. Las fechas históricas están permitidas.

El servidor fija autores, fechas de registro, actualización y finalización. Solo propietario o miembros con ambos permisos `pacientes` y `tratamientos` pueden leer y escribir. Recepción y cuentas ajenas no tienen acceso a estas notas clínicas. No se permiten escrituras directas a tabla.

Crear conserva una clave de reintento. Editar conserva la revisión exacta: una modificación concurrente distinta se rechaza; un reintento con los mismos valores tras perderse la respuesta devuelve el registro guardado. En conflicto, actualizar la lista, cancelar el borrador y editar la versión actual. Los errores conservan el formulario y no muestran una lista vacía como si la consulta hubiera tenido éxito.

Los avisos temporales se retiran únicamente de Recordatorios; los demás módulos que los muestran siguen en demostración. No se trasladan tareas antiguas de memoria ni se suben datos de demostración.

## Verificar

`npm run test:patients`, TypeScript y ESLint en los archivos modificados. Probar con dos sesiones reales después de ejecutar el SQL: crear, recargar, editar, completar y reabrir; comprobar conflicto con dos editores y acceso denegado desde recepción u otra clínica. El agente no ejecuta DDL con la clave pública.

Validación local realizada: 39 pruebas aprobadas, TypeScript y ESLint sin errores. Navegador aislado con respuestas simuladas: doble clic, respuesta perdida y reintento sin duplicación, completar/reabrir, conflicto entre editores con conservación del borrador y denegación de lectura sin falso estado vacío. La migración y las pruebas PostgreSQL quedan pendientes de ejecución en Supabase.
