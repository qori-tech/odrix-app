# Planes de tratamiento conectados

El usuario indicó que completó su activación y prueba el 1 de diciembre de 2026.
El agente no ejecutó esas comprobaciones con credenciales administrativas.

## Activar

1. Ejecuta completa `supabase/migrations/202611250005_treatment_plans.sql` en una
   consulta nueva. No repitas las migraciones anteriores.
2. Ejecuta como postgres `supabase/test-treatment-isolation.sql` completo. Requiere
   dos cuentas existentes y no crea usuarios. Sus registros de prueba se revierten
   en un único bloque. Aviso esperado: `Treatment RLS tests passed: 11 checks...`;
   algunos editores muestran éxito sin filas.
3. Recarga la app o usa Recargar tratamientos / Descartar y recargar tratamientos,
   después de conservar cualquier borrador que necesites mantener.

El agente no ejecutó este SQL con credenciales administrativas. La migración y su
prueba remota quedan pendientes de activación por el usuario.

## Comportamiento

Se guardan nombre del plan, diagnóstico, zona, objetivo, inicio, sesiones previstas,
estado y profesional responsable. Los estados admitidos son Planificado, En curso,
Finalizado y Suspendido. La pantalla general permite iniciar, suspender, reanudar y
finalizar; el formulario permite editar los campos y estados, incluso para registrar
información histórica. Finalizar un plan no concluye automáticamente al paciente.

Pantalla general y ficha leen de un almacén compartido cargado desde Supabase.
El tablero muestra el título del primer plan en curso, o el planificado, o el más
reciente si no hay ninguno de esos. Fallos de carga no se presentan como ausencia
de tratamientos. No hay sincronización en tiempo real: recarga para ver cambios
hechos desde otra sesión.

Las altas mantienen una clave de petición para reintentos. Las ediciones exigen
`updated_at`, evitando sobrescribir cambios de otra sesión. Si un reintento de alta
recupera un plan que ya se guardó con otros datos, el formulario conserva el borrador
y lo vincula al plan recuperado, para que una segunda acción explícita aplique esos
cambios como edición. Cerrar o descartar un formulario pierde su clave temporal;
revisa la lista antes de repetir un alta de resultado incierto.

## Acceso

Solo propietario o miembros con ambos permisos `pacientes` y `tratamientos`.
No se permite acceso de recepción, lectura de otras clínicas ni escrituras directas
a la tabla. Los planes no pueden cambiar de paciente o clínica durante una edición.
El servidor registra cuenta y fechas de creación y última actualización; no es aún
un historial inmutable de auditoría.

El nombre del profesional responsable es un campo clínico editable, distinto del
autor autenticado que guarda el plan. No concede permisos. Vincularlo al catálogo
de miembros reales queda para la conexión del equipo.

## Validación

TypeScript y ESLint; `npm run test:patients` incluye 19 pruebas, cinco de tratamientos.
Navegador con respuestas simuladas: alta y doble clic, inicio, edición, conflicto sin
perder borrador ni alterar datos del servidor, suspensión, reanudación, finalización,
coincidencia en ficha/tablero y recarga sin escrituras. No se crearon usuarios ni
tratamientos reales durante estas pruebas. Falta ejecutar la prueba SQL y repetir
el flujo con sesiones reales.

Sesiones y evolución tienen su conexión preparada mediante la migración 006;
consulta [SESIONES-SUPABASE.md](./SESIONES-SUPABASE.md). Archivos, presupuestos
y pagos siguen temporales.
