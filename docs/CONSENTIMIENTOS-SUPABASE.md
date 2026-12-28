# Consentimientos del paciente

## Activación

1. Aplicar completa `supabase/migrations/202612020010_patient_consents.sql` como postgres en SQL Editor. Requiere las migraciones anteriores, incluida 009 de documentos. No repetir migraciones ya aplicadas.
2. Ejecutar completo `supabase/test-consent-isolation.sql`. Requiere dos usuarios existentes en Auth, no crea usuarios ni archivos de Storage y revierte los registros de prueba. Aviso esperado: `Consent RLS tests passed: 23 checks`.
3. Recargar la app → Pacientes → ficha → Consentimientos.

## Qué guarda

Alcance/procedimiento, tratamiento opcional, fecha, decisión Pendiente/Aceptado/Rechazado, nombre del paciente o representante legal, observaciones y documento opcional. Aceptado y Rechazado requieren identificar a quien expresa la decisión. No captura firmas electrónicas ni verifica la identidad del representante.

Solo documentos confirmados, de categoría Consentimiento y del mismo paciente/clínica. Un archivo ligado a un tratamiento solo se asocia a un consentimiento de ese tratamiento; un archivo general puede usarse con cualquiera del paciente. Puede subirse desde el formulario con el flujo privado de Documentos; al terminar hay que seleccionarlo como adjunto. Las subidas incompletas se gestionan en la pestaña Documentos. Un documento no adjuntado no se borra al cancelar el formulario.

Las decisiones pendientes pueden guardarse sin persona ni adjunto. El archivo es opcional también al registrar una decisión: la pantalla indica expresamente cuando no existe documento asociado.

## Versiones y acceso

El servidor asigna autores, fechas y revisión. Cada escritura añade una instantánea a `patient_consent_versions` mediante un trigger. Editar conserva la decisión y el archivo de versiones anteriores, consultables con Ver versiones. No hay eliminación de registros ni modificación del historial desde el cliente.

Permisos clínicos `pacientes` y `tratamientos`; recepción, personas ajenas a la clínica y visitantes no pueden acceder. No se permiten escrituras directas a tablas. Las claves foráneas compuestas impiden asociaciones a otros pacientes o clínicas.

La creación conserva una clave de reintento. Editar exige la revisión leída; un reintento exacto tras perder la respuesta devuelve la versión guardada sin duplicar el historial. Una edición concurrente diferente se rechaza conservando el borrador: actualizar lista, cancelar borrador y editar la versión actual. Las fechas iniciales y las horas del historial usan la zona de la clínica.

Se retiró el almacén temporal de documentos/consentimientos del proveedor de clínica. No se importan registros de demostración. Otros módulos que indiquen cambios temporales mantienen su estado anterior.

## Verificación

`npm run test:patients`, TypeScript y ESLint en archivos modificados. El script SQL usa metadatos de documentos simulados y no prueba la entrega de archivos: después de aplicar, probar con cuentas reales un documento privado, recarga, edición y consulta de versiones, además de aislamiento entre clínicas y roles.

Verificación local: 56 pruebas aprobadas, TypeScript y ESLint sin errores. Navegador aislado con respuestas simuladas: validación de persona, subida y selección de adjunto privado, doble clic, pérdida de respuesta al crear y editar, reintentos sin duplicar versiones, consulta y recuperación del historial, conflicto conservando el borrador y recarga. La migración y las 23 comprobaciones PostgreSQL quedan pendientes de ejecución en Supabase; no se crearon usuarios ni consentimientos reales durante la prueba.
