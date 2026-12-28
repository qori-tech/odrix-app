# Antecedentes clínicos

El usuario indicó que completó la activación y prueba de antecedentes el
25 de noviembre de 2026. El agente no ejecutó el SQL con credenciales administrativas.

## Activar

1. En una consulta nueva del editor SQL, ejecuta completa
   `supabase/migrations/202611250003_patient_histories.sql`.
2. Ejecuta como postgres `supabase/test-history-isolation.sql` completo.
   Requiere dos cuentas existentes y no crea usuarios. Tiene diez comprobaciones;
   sus datos de prueba se revierten automáticamente. El editor puede mostrar éxito
   sin filas y, en los avisos, `History RLS tests passed: 10 checks...`.
3. Abre Pacientes → ficha → Antecedentes. Si estaba abierta, usa Descartar y recargar
   después de conservar los cambios locales que quieras mantener.

La migración aún no ha sido aplicada ni probada con acceso administrativo por el
agente. No repitas migraciones anteriores ni vuelvas a ejecutar esta después de
aplicarla con éxito. La prueba SQL distingue sus fallos de permisos esperados de
fallos reales y no usa tablas temporales.

## Qué guarda

Alergias, condiciones, medicación, cirugías, antecedentes odontológicos y otras
observaciones, con límite de 4000 caracteres por campo. Vacío significa sin
registrar; no se rellena automáticamente con hallazgos negativos.
Al marcar revisados se registra quién y cuándo desde la identidad del servidor.
Editar un campo vuelve a desmarcar revisados. Desmarcar elimina esa marca de
revisión al guardar. También se conserva quién y cuándo hizo la última actualización;
esto no constituye todavía un historial inmutable de auditoría.

## Acceso y conflictos

Solo propietario o miembros con ambos permisos `pacientes` y `tratamientos`.
Recepción y usuarios de otras clínicas no pueden leer ni modificar antecedentes.
No hay escritura directa a tablas desde el cliente. La cuenta y las fechas de
revisión no se toman de datos enviados por el navegador.

La lectura RPC comprueba explícitamente el permiso actual y la existencia del
paciente. No trata una denegación RLS como ausencia de antecedentes. La alerta de
alergias se consulta al abrir la ficha y se actualiza tras guardar, sin depender
de la caché temporal de tratamientos.

Cada guardado exige la revisión leída (`updated_at`). Un cambio simultáneo provoca
un conflicto en lugar de sobrescribir datos. Si se pierde la respuesta de una
escritura confirmada en el servidor, un reintento puede indicar conflicto: recarga
antes de repetir. Ante fallos se conserva el borrador y no se muestra éxito.
Descartar y recargar reemplaza explícitamente el borrador con los datos del servidor.

## Verificación realizada

TypeScript, ESLint y `npm run test:patients` (8 pruebas de modelo). Navegador con
respuestas simuladas: alta de antecedentes y doble clic, marca de revisión, conflicto
sin perder texto, denegación de lectura que oculta el formulario, recuperación al
recargar y alerta de alergias al reabrir la ficha. No se crearon usuarios ni se
guardaron datos reales durante esas pruebas. La ejecución del SQL y la prueba de
permisos reales siguen pendientes del paso Activar.

Odontograma tiene su conexión preparada mediante la migración 004; consulta
[ODONTOGRAMA-SUPABASE.md](./ODONTOGRAMA-SUPABASE.md). Planes, evolución, documentos
y pagos continúan temporales.
