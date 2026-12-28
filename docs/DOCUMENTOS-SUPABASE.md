# Documentos privados del expediente

## Activación

1. Ejecutar completo `supabase/migrations/202612020009_patient_documents.sql` como postgres en SQL Editor, después de las migraciones anteriores. No repetir una migración ya aplicada.
2. Ejecutar completo `supabase/test-document-isolation.sql`. Requiere dos usuarios existentes en Auth y revierte sus registros de prueba. Resultado esperado: `Document RLS tests passed: 13 checks`.
3. Recargar la web → Pacientes → ficha → Documentos. Elegir categoría, tratamiento opcional y descripción, después seleccionar los archivos.

## Comportamiento

PDF, JPEG, PNG y WEBP, hasta 20 MB por archivo y diez archivos en cada cola. El bucket `nego-patient-documents` es privado. Rutas, autor y fecha de registro se fijan en el servidor; la fecha del documento se inicia con el día de la clínica. Las categorías son Radiografía, Fotografía, Consentimiento y Otro.

Se guarda una reserva antes del archivo y se verifica tamaño/MIME en Storage antes de confirmar. Los reintentos conservan la clave y la categoría, tratamiento, fecha y descripción elegidos inicialmente. Los archivos confirmados no se sobrescriben ni se eliminan desde esta interfaz. Los incompletos permiten completar o descartar primero el objeto y después la reserva. Quitar de la cola solo libera la copia local: una reserva ya creada se descarta mediante su botón independiente.

La asociación al tratamiento se valida mediante una clave foránea compuesta para impedir enlazar otro paciente o clínica. Sin planes disponibles puede adjuntarse al expediente general.

`Consultar archivo` descarga con la sesión autenticada. Después aparecen Abrir y Descargar con un enlace local temporal; las imágenes pueden previsualizarse y los PDF no se incrustan en la ficha. Cerrar archivo, salir de la categoría o cerrar la ficha libera ese enlace. No se generan URLs públicas ni firmadas. Disponible en web; el selector nativo sigue pendiente.

Acceso para propietario o miembros con ambos permisos `pacientes` y `tratamientos`. Recepción y cuentas ajenas no pueden consultar estos archivos. Los pendientes son visibles solo para su autor; los confirmados se comparten con el equipo clínico autorizado. Las políticas restrictivas protegen este bucket frente a políticas permisivas ajenas sin cambiar otros buckets.

Las fotografías por sesión siguen en su galería independiente. La pestaña Consentimientos requiere la migración 010: [CONSENTIMIENTOS-SUPABASE.md](./CONSENTIMIENTOS-SUPABASE.md). Subir un archivo con esa categoría no registra por sí solo una decisión ni captura una firma. No se migran automáticamente documentos de demostración.

## Verificación

`npm run test:patients`, TypeScript y ESLint en archivos modificados. El script SQL prueba metadatos y permisos, no entrega binaria real. Tras aplicar: subir una imagen y un PDF, recargar, consultar/descargar y filtrar; verificar acceso denegado desde recepción y otra clínica. El agente no ejecuta DDL con una clave pública ni fabrica objetos de Storage mediante SQL.

Verificación local realizada: 49 pruebas aprobadas, TypeScript y ESLint sin errores. Navegador aislado con respuestas simuladas: PDF e imagen con metadatos y tratamiento, recarga, consulta diferida con URL local, liberación al cerrar, filtros, fallo de subida y reintento, respuesta perdida, completar/descartar pendientes y denegación de lectura sin falso contador cero. La migración y la entrega binaria real siguen pendientes de ejecución en Supabase.
