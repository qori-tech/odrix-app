# Odontograma conectado

El usuario confirmó haber completado su activación y prueba el 25 de noviembre
de 2026. El agente no verificó el SQL con acceso administrativo.

## Activación pendiente

1. Ejecuta completa `supabase/migrations/202611250004_dental_findings.sql` en una
   consulta nueva del editor SQL. No repitas las migraciones anteriores.
2. Ejecuta como postgres `supabase/test-dental-isolation.sql` completo.
   Usa dos cuentas existentes, no crea usuarios, y revierte sus registros de
   prueba dentro de una única sentencia. El aviso esperado es
   `Dental RLS tests passed: 10 checks...`; algunos editores muestran éxito sin filas.
3. Abre una ficha → Odontograma. Si estaba abierta, usa Descartar y recargar
   después de conservar cualquier borrador que quieras mantener.

El agente no ejecutó estos archivos en PostgreSQL remoto: no hay conexión
administrativa disponible. El aviso de migración pendiente evita tratar un fallo
de carga como un odontograma sin registros.

## Comportamiento

Los registros incluyen pieza FDI permanente o temporal, superficies, hallazgo,
estado, fecha y observaciones. El mapa usa el registro de fecha más reciente por
pieza y, para la misma fecha, el último guardado. Los registros anteriores siguen
visibles. Sin marca significa sin información registrada.

Cada guardado añade un registro; no hay edición ni borrado del historial en este
paso. Dos registros independientes de sesiones distintas no se sobrescriben.
Para ver cambios de otra sesión, recarga el odontograma: no hay suscripción en tiempo real.

La clave de petición se conserva al reintentar un guardado que falló, evitando
duplicar el mismo registro si el servidor lo guardó pero se perdió la respuesta.
Si el usuario cambió el borrador antes de un reintento y se recupera el registro
anterior, la interfaz lo indica y conserva el borrador para su revisión. Cerrar o
descartar el formulario reemplaza esa clave: revisa los registros antes de repetir
un alta incierta.

Autor y fecha de creación se registran en el servidor. El cliente no puede enviar
un autor arbitrario ni atribuir el registro al odontólogo asignado. Si el autor es
la cuenta actual, la interfaz muestra su nombre; otros autores usan el nombre
registrado en el servidor, con una etiqueta neutra si su perfil aún no tiene nombre.

Solo propietario o miembros con `pacientes` y `tratamientos` pueden consultar y
añadir registros. Recepción y usuarios de otras clínicas no tienen acceso. La
lectura comprueba permisos actuales y existencia del paciente explícitamente.
El servidor valida numeración FDI y superficies igual que el formulario; no admite
superficies incompatibles ni combinaciones de pieza completa con superficies parciales.

## Validación realizada

TypeScript y ESLint sin errores; `npm run test:patients` pasa 14 pruebas (6 del
odontograma). Navegador con respuestas simuladas: guardado, doble clic, respuesta
perdida seguida de reintento sin duplicación, recarga al reabrir y denegación que
oculta el mapa seguida de recuperación. No se guardaron datos reales ni se crearon
usuarios durante estas pruebas. La prueba SQL de permisos aún debe ejecutarse.

Tratamientos tiene su conexión preparada mediante la migración 005; consulta
[TRATAMIENTOS-SUPABASE.md](./TRATAMIENTOS-SUPABASE.md). Evolución, recordatorios,
archivos y pagos continúan temporales.
