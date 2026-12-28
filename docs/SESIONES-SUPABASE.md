# Sesiones y evolución clínica

## Activar

1. Ejecuta completa `supabase/migrations/202612010006_clinical_sessions.sql` en una
   consulta nueva. Requiere las tablas de pacientes y planes de las migraciones previas.
2. Ejecuta como postgres `supabase/test-session-isolation.sql` completo. Usa dos
   cuentas existentes, no crea usuarios y revierte sus registros de prueba dentro
   de una única sentencia. Aviso esperado: `Session RLS tests passed: 10 checks...`;
   algunos editores muestran éxito sin filas.
3. Recarga la app o usa Actualizar historial en la ficha → Evolución.

El agente no ha aplicado esta migración con acceso administrativo. La ejecución
remota y la prueba de RLS siguen pendientes del usuario. No repitas migraciones
anteriores ni esta después de aplicarla con éxito.

## Qué guarda

Fecha de atención, tipo, procedimiento, pieza o zona, observaciones y seguimiento.
La fecha inicial se calcula en la zona horaria de la clínica y puede editarse para
registrar atenciones históricas. Autor y fecha de registro se fijan en el servidor.

Una sesión puede ser general o estar vinculada a un plan del mismo paciente y
clínica. La clave foránea compuesta impide asociarla al tratamiento de otra persona.
El historial, los conteos de atenciones por plan y la última visita usan la misma
fuente compartida. Las atenciones generales no incrementan el conteo de un plan.
Los estados de carga y error no se presentan como cero atenciones.

Los registros son aditivos: no hay edición ni eliminación desde el cliente en
este paso. Cada nueva atención conserva las anteriores. Registrar una sesión no
finaliza automáticamente el tratamiento ni modifica la etapa del paciente.
El timeline puede mostrar las fechas de inicio de los planes junto con las sesiones;
esos hitos de inicio no cuentan como atenciones.

La clave de petición permite reintentar una operación sin duplicarla si el servidor
guardó pero se perdió la respuesta. Un resultado ya guardado con otros datos se
muestra para revisión y conserva el borrador, sin afirmar que los nuevos cambios
se aplicaron. Cerrar/cancelar pierde la clave del borrador; revisa el historial antes
de repetir una operación cuyo resultado sea incierto. No hay sincronización en
tiempo real: Actualizar historial consulta los registros de otras sesiones.

## Acceso

Propietario o miembros con ambos permisos `pacientes` y `tratamientos`.
Recepción, usuarios ajenos a la clínica y visitantes no tienen acceso. La lectura
RPC comprueba permisos actuales explícitamente. No hay escrituras directas a tabla.
El autor autenticado es distinto del responsable indicado en el plan y no se acepta
como un parámetro del navegador.

## Fotografías y otros adjuntos

La integración privada de fotografías requiere la migración 007. Consulta
[FOTOGRAFIAS-SUPABASE.md](./FOTOGRAFIAS-SUPABASE.md). Se adjuntan a atenciones
ya guardadas y se muestran en Evolución y Documentos. Otros archivos requieren
la migración 009: [DOCUMENTOS-SUPABASE.md](./DOCUMENTOS-SUPABASE.md).
Los consentimientos requieren la migración 010: [CONSENTIMIENTOS-SUPABASE.md](./CONSENTIMIENTOS-SUPABASE.md).

## Verificación

TypeScript y ESLint sin errores. `npm run test:patients`: 24 pruebas, cinco de sesiones.
Navegador con respuestas simuladas: doble clic, atención con plan y general,
respuesta perdida y reintento sin duplicación, conteo por plan, denegación de
lectura sin historial vacío engañoso y recuperación. No se crearon usuarios ni se
guardaron atenciones reales. La prueba PostgreSQL queda pendiente de Activar.
