# Catálogo de servicios · fase 013

Ejecuta en el SQL Editor de Supabase, después de la fase 012:

1. `supabase/migrations/202612020013_clinic_services.sql`
2. `supabase/test-services-isolation.sql`, completo, con dos usuarios registrados en Auth.

Resultado esperado: `Clinic services RLS tests passed: 23 checks. Fixture writes rolled back.` La prueba no crea usuarios y revierte sus datos de ejemplo. La migración y esta prueba requieren ejecución en tu proyecto; las verificaciones locales no las sustituyen.

En Configuración → Servicios puedes crear, editar, activar y desactivar servicios. Los datos se leen desde Supabase y sobreviven a una recarga. El catálogo empieza vacío; no se copian servicios de demostración. Usa Recargar catálogo para recuperar una lectura fallida o actualizar un conflicto de edición. Si el editor contiene cambios, ciérralo antes de recargar; una operación fallida conserva el formulario.

Cada servicio incluye nombre, descripción, precio de referencia, moneda, duración y estado. El precio se almacena en centavos enteros (se admite cero); monedas: USD, VES, BOB y EUR. Duraciones: 15, 30, 45, 60, 90 y 120 minutos. Los nombres no se duplican dentro de una clínica, aunque el servicio esté inactivo; se comparan sin acentos, diferencias de mayúsculas ni espacios repetidos.

Todos los miembros de la clínica pueden consultar. El propietario y los miembros con permiso real `configuracion` pueden guardar. El servidor comprueba los permisos en cada escritura; el cliente no decide el autor. Las tablas tienen RLS, las mutaciones directas están revocadas y las revisiones quedan registradas en `clinic_service_versions` (consulta restringida a configuración).

Cada formulario conserva un UUID durante los reintentos; el servidor devuelve la misma revisión si una respuesta se perdió pero el cambio ya quedó guardado. Las ediciones distintas con una revisión antigua se rechazan para evitar sobrescribir cambios de otra persona. Las escrituras de catálogo se serializan por clínica.

El selector de servicios de las citas usa el catálogo persistido y solo ofrece servicios activos. Elegir uno copia su nombre, precio, moneda y duración; modificar después el catálogo no altera esas copias. Las citas se conectan en la [fase 016](AGENDA-SUPABASE.md). El precio del catálogo no registra un pago ni crea un presupuesto automáticamente. No se eliminan servicios desde el cliente.

Validación local: 81 pruebas de regresión y modelos, TypeScript y ESLint de los archivos modificados. Prueba de navegador en contextos aislados con Auth y fetch simulados: creación, respuesta perdida y reintento sin duplicados, edición del precio, activación/desactivación, recarga, conflicto sin pérdida del borrador, recuperación de lectura y miembro de solo lectura. Sin errores de consola ni escrituras remotas reales. La prueba de aislamiento de PostgreSQL se ejecuta por separado en Supabase.
