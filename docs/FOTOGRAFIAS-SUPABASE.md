# Fotografías privadas por atención

## Activación

1. Después de las migraciones 001–006, ejecutar completo `supabase/migrations/202612010007_session_photos.sql` en SQL Editor como postgres. Crea el bucket privado, tabla, funciones y políticas. No requiere claves secretas en el cliente.
2. Ejecutar completo `supabase/test-photo-isolation.sql`. Requiere dos cuentas existentes en Authentication. Resultado esperado: `Photo RLS tests passed: 12 checks`. El propio bloque revierte sus registros de prueba. No crea usuarios ni archivos físicos.
3. Recargar la web. En Pacientes → ficha → Evolución, registrar una atención y añadir fotografías a esa atención guardada.

## Comportamiento

- JPEG, PNG o WEBP, hasta 20 MB por archivo; máximo diez archivos en cada cola de subida. Disponible en la versión web.
- Las imágenes pertenecen a una clínica, paciente y atención; autor y ruta se calculan en el servidor. Los nombres originales no forman parte de la ruta.
- La subida reserva metadatos, envía el archivo y confirma que Storage contiene el tamaño y MIME esperados. Un reintento conserva su reserva y evita duplicados.
- Si se interrumpe, la reserva queda pendiente. `Completar subida` comprueba el archivo existente; `Descartar subida` elimina primero el objeto pendiente y luego su reserva. Si el archivo nunca llegó, volver a seleccionarlo permite una nueva subida.
- Fotografías disponibles en Evolución y Documentos. Comparación A/B con la fecha de la atención. Se descargan con la sesión autenticada cuando entran en pantalla y se muestran mediante URLs locales temporales que se liberan al salir de vista.
- Requiere permisos `pacientes` y `tratamientos`. Recepción, personas ajenas a la clínica y visitantes anónimos no tienen acceso. Las imágenes confirmadas no se sobrescriben ni se eliminan desde esta interfaz.
- Otros documentos requieren la migración 009: ver [DOCUMENTOS-SUPABASE.md](./DOCUMENTOS-SUPABASE.md). Consentimientos requiere la migración 010: [CONSENTIMIENTOS-SUPABASE.md](./CONSENTIMIENTOS-SUPABASE.md). Los módulos que indican cambios temporales siguen pendientes.

## Verificación

`npm run test:patients`: validación de archivos, carga ordenada, tamaño, reintentos y respuesta perdida; también conserva las pruebas de módulos anteriores.

`npx tsc --noEmit` y ESLint sobre los archivos modificados.

El script SQL comprueba metadatos y permisos; no prueba la entrega binaria de Storage. Tras aplicarlo, comprobar con cuentas reales: subir dos imágenes, recargar, abrirlas y compararlas; comprobar acceso denegado desde otra clínica y recepción. No modificar directamente `storage.objects` para simular archivos.

Verificación local realizada: 33 pruebas aprobadas, TypeScript y ESLint sin errores. Navegador aislado con respuestas simuladas: carga múltiple, imágenes locales visibles, comparación, cola tras fallo, reintento sin duplicar, respuesta perdida y galería de Documentos. La migración y la entrega binaria real siguen pendientes de activación en el proyecto de Supabase.
