# Presupuestos, abonos y saldos

## Activar

1. Ejecutar completa `supabase/migrations/202612020011_patient_finances.sql` como postgres en SQL Editor, después de las migraciones anteriores. Requiere PostgreSQL 15 o posterior para la vista con seguridad del invocador. No repetir migraciones ya aplicadas.
2. Ejecutar completo `supabase/test-finance-isolation.sql`. Requiere dos cuentas existentes en Auth, no crea usuarios y revierte todos sus registros de prueba. Aviso esperado: `Finance RLS tests passed: 30 checks`.
3. Recargar → Pacientes → ficha → Presupuestos y pagos.

## Alcance

Presupuestos por paciente y tratamiento opcional: conceptos, cantidades de 1 a 999, moneda USD/VES/BOB/EUR, estado Borrador/Aprobado/Rechazado y observaciones. Entre 1 y 100 conceptos; total máximo de 999.999.999,99 unidades de moneda. Precios y abonos se almacenan como centavos enteros. Los totales se recalculan en el servidor; el cliente no envía un saldo fiable ni se realizan conversiones de moneda.

Solo se registran abonos de presupuestos aprobados: importe, fecha no futura según la zona de la clínica, método, referencia y observaciones. La moneda se hereda del presupuesto; no puede asignarse otra al abono. El saldo se deriva de todos los pagos mediante una vista con RLS. No se procesan cobros con bancos o tarjetas, ni se generan facturas fiscales.

Una vez que hay abonos, el presupuesto queda bloqueado para edición en cliente y servidor. Los pagos son aditivos y no pueden editarse ni eliminarse desde esta interfaz. Cancelar abono solo cierra el formulario antes de guardarlo. Anulaciones, devoluciones y ajustes contables requieren un flujo posterior; no se inventan pagos negativos para corregir importes.

## Permisos y consistencia

Propietario o miembros con ambos permisos `pacientes` y `pagos`. Recepción puede acceder a esta pestaña con esos permisos sin obtener acceso a antecedentes, odontograma o evolución clínica. Un profesional sin Pagos no ve ni modifica estos importes. En recepción, los tratamientos clínicos no se cargan: puede crear presupuestos generales o conservar la asociación existente de uno ya guardado.

Presupuestos, pagos, versiones y vista tienen permisos de lectura restringidos; no se permiten escrituras directas desde clientes. Las claves foráneas compuestas impiden asociar otra clínica, paciente o moneda.

Crear, editar y registrar abonos conservan claves/revisiones para los reintentos. Cada pago bloquea la misma fila de presupuesto que una edición antes de comprobar estado y saldo. Dos registros simultáneos vuelven a comprobar el saldo al obtener el bloqueo. El reintento de un abono ya registrado se reconoce antes de comprobar el saldo restante, incluso si quedó pagado por completo. Si el servidor devuelve datos distintos a los intentados, la pantalla conserva el borrador y pide revisar el historial antes de otra operación.

Las ediciones previas a los pagos conservan instantáneas en `patient_budget_versions`, protegidas frente a escrituras del cliente. El historial de abonos se muestra en la ficha. La consulta visual de versiones de presupuestos queda fuera de este paso. Autor y fechas de registro se fijan en el servidor.

La pestaña financiera deja de usar el almacén temporal de la clínica. No se importan presupuestos ni pagos de demostración. El dashboard todavía muestra estadísticas de demostración; no representa estos saldos reales.

## Verificar

`npm run test:patients`, TypeScript y ESLint en los archivos modificados. El SQL comprueba cálculos, reintentos, bloqueos de edición, permisos y saldos de forma secuencial. Después de aplicarlo, probar dos sesiones reales registrando abonos sobre el mismo saldo en paralelo: uno debe rechazarse si ambos importes juntos lo superan. Probar recarga, reintento tras perder respuesta y acceso desde recepción, un profesional sin Pagos y otra clínica.

Verificación local realizada: 66 pruebas aprobadas, TypeScript y ESLint sin errores. Navegador aislado con respuestas simuladas: presupuesto con centavos exactos, doble clic y respuesta perdida sin duplicados, rechazo de exceso de saldo, abono parcial y completo, recuperación tras actualizar un saldo cero, bloqueo de edición con pagos, recarga, errores de lectura sin falso estado vacío y permisos de Recepción frente a un profesional sin Pagos. No se registraron presupuestos ni pagos reales. La migración, las 30 comprobaciones SQL y la concurrencia PostgreSQL con sesiones reales quedan pendientes de ejecución en Supabase.
