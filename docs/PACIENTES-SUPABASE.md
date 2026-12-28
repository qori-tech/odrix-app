# Pacientes: primera conexión

## Activar

La migración de clínicas ya está aplicada según la confirmación del usuario.
Una consulta remota de cero filas confirmó el 22 de noviembre de 2026 que
`patients` y `patient_intakes` existen en la API y rechazan acceso público con
HTTP 401 / PostgreSQL 42501. Esto no prueba acceso con sesión ni aislamiento.
Si ya aplicaste la segunda migración, no la vuelvas a ejecutar.

1. Solo si las tablas todavía no existen: ejecuta `supabase/migrations/202611220002_patients.sql` en SQL Editor.
2. Ejecuta `supabase/verify-patients.sql` para revisar estructura y privilegios.
3. Abre Pacientes y pulsa Actualizar pacientes, o recarga la app.

La migración es transaccional, no copia pacientes de ejemplo y no debe repetirse
después de aplicarla con éxito. Sin ella, la app muestra un aviso de activación.

## Qué persiste

- Nombre, identificación, nacimiento, teléfono, correo y contacto de emergencia.
- Etapa del tablero y responsable, si se asigna el usuario autenticado.
- Motivo de consulta, separado de los datos de contacto en `patient_intakes`.

No se asignan odontólogos de demostración a registros reales. Hasta conectar el
equipo real, el formulario permite Sin asignar o la cuenta actual con acceso
clínico. Los nombres repetidos se admiten: la identidad de cada ficha es su UUID.
Documento no vacío es único por clínica, ignorando mayúsculas y espacios.

`pacientes` permite datos de contacto y etapas; el motivo requiere además
`tratamientos`. El propietario dispone de ambos. Las consultas incluyen clínica
y las políticas del servidor vuelven a verificar los permisos. No hay escrituras
directas a las tablas desde el cliente ni eliminación de pacientes en este paso.

`save_patient` valida y guarda atómicamente contacto y motivo; usa una clave de
petición para reintentos de altas y `updated_at` para rechazar ediciones obsoletas.
La interfaz espera la confirmación y vuelve a leer el registro antes de mostrar
éxito. Ante un fallo de lectura posterior a una escritura, reintentar el alta
conserva la misma clave. Tras cerrar el modal y perder esa clave, actualiza la lista
antes de repetir el alta. Nombres duplicados por sí solos no identifican personas.

## Lo que sigue temporal

Recordatorios, documentos, consentimientos y pagos. Sesiones y evolución tienen
su conexión preparada con la migración 006, pendiente de activar; consulta
[SESIONES-SUPABASE.md](./SESIONES-SUPABASE.md). Tratamientos tiene
su conexión con la migración 005, cuya activación confirmó el usuario; consulta
[TRATAMIENTOS-SUPABASE.md](./TRATAMIENTOS-SUPABASE.md).
Antecedentes tiene su propia conexión y el usuario confirmó su activación;
consulta [ANTECEDENTES-SUPABASE.md](./ANTECEDENTES-SUPABASE.md). Odontograma tiene
su conexión con la cuarta migración, cuya activación confirmó el usuario; consulta
[ODONTOGRAMA-SUPABASE.md](./ODONTOGRAMA-SUPABASE.md).
La ficha señala las secciones temporales. Sus registros
temporales también se indexan por UUID para separar personas con el mismo nombre.
Agenda, servicios, estadísticas, equipo y edición de roles aún no están conectados.

## Validación

`npm run test:patients` comprueba carga de escritura por permiso, identidad,
revisión esperada y mensajes de error. TypeScript y ESLint comprueban los archivos.
Pruebas de navegador con respuestas simuladas, sin usuarios o datos reales:
alta y doble clic, cambio de etapa, ficha de contacto, fallo de escritura sin
cambio optimista y dos personas con el mismo nombre e IDs diferentes.

Pendiente tras aplicar el SQL: repetir con sesiones reales, recargar y comprobar
persistencia, verificar aislamiento entre dos clínicas y un rol de recepción,
documento duplicado y conflictos de edición. Las pruebas simuladas y la revisión
estructural no validan RLS real.

## Prueba de aislamiento en PostgreSQL

Ejecuta `supabase/test-patient-isolation.sql` completo en SQL Editor. Requiere dos
cuentas registradas y no anónimas en Authentication → Users. No crea cuentas ni
envía correos. Usa sus IDs como identidades para probar las políticas de PostgreSQL;
no usa ni necesita sus contraseñas.

La versión corregida contiene una sola sentencia `DO`, sin tablas temporales.
Usa variables locales y una subtransacción que revierte todos sus registros mediante
una excepción interna de éxito. Los errores reales se propagan y también revierten
las escrituras. No conserva registros ni modifica clínicas existentes. Comprueba:

- Aislamiento de lectura y escritura entre dos clínicas.
- Reintentos del alta sin duplicación.
- Documento duplicado y edición con revisión obsoleta rechazados.
- Imposibilidad de asignar un rol de otra clínica.
- Recepción puede editar contacto, pero no leer ni cambiar motivo clínico.
- Recepción no puede elevar su propio rol.
- Acceso anónimo y escrituras directas a las tablas denegados.

No se ha ejecutado este archivo desde el agente: no hay conexión administrativa.
Abre una consulta nueva, sustituye el contenido anterior por el archivo completo
y ejecútalo como `postgres`, sin seleccionar fragmentos. No reapliques las migraciones.
El resultado esperado es éxito sin filas; si el editor muestra avisos, incluye
`Patient RLS tests passed: 14 checks...`. El aviso solo se emite después de comprobar
que los registros de prueba han desaparecido. Si la versión anterior dejó una
transacción abierta o abortada, ejecuta primero `ROLLBACK;` por separado.
Si aparece otro error, conserva su mensaje completo y contexto.
Esta prueba valida políticas usando roles/claims SQL; después sigue pendiente
probar inicio de sesión y persistencia desde la app con cuentas reales.
