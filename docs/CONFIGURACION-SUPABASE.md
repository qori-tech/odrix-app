# Configuración de clínica

## Activar

1. Aplicar completo `supabase/migrations/202612020012_clinic_settings.sql` como postgres en SQL Editor. No repetir migraciones ya aplicadas.
2. Ejecutar completo `supabase/test-clinic-settings-isolation.sql`. Requiere dos cuentas existentes en Auth, revierte sus registros y no sube imágenes. Aviso esperado: `Clinic settings RLS tests passed: 24 checks`.
3. Recargar la app → Configuración → Clínica. Configurar días y horas reales; inicialmente todos los días están cerrados. Agenda permite guardar la duración y el margen entre citas con el mismo botón Guardar cambios.

## Datos y permisos

Nombre, teléfono, dirección, siete días ordenados, apertura/cierre, duración 15/30/45/60 minutos y margen 0/5/10/15 minutos. Cierre a las 24:00 permitido; no se contemplan turnos que crucen medianoche. La zona horaria sigue siendo la elegida al crear la clínica; no se cambia desde este formulario.

Los miembros consultan la configuración y las imágenes; solo propietario o miembros con `configuracion` pueden guardar. Se sustituyen las actualizaciones directas de la tabla clinics por una RPC que valida el conjunto y exige la revisión leída. El reintento exacto de un guardado confirmado devuelve su versión sin duplicarla. Otro cambio simultáneo exige descartar y recargar. Las versiones se conservan en clinic_settings_versions, sin editor de historial en este paso.

Al entrar se espera a la configuración real. Si falta la migración o falla la lectura inicial, se muestra un error con Reintentar y Cerrar sesión; no se abre la agenda con horarios de demostración. Una recarga posterior mantiene la navegación y la última configuración confirmada: si falla, muestra un aviso y bloquea el guardado hasta recuperar la lectura. Descartar y recargar solo reemplaza el borrador cuando la consulta termina correctamente. El nombre actualizado se refleja en el menú lateral. El catálogo, avisos, equipo y citas continúan pendientes de conexión.

## Logo y portada

Imágenes JPEG/PNG/WEBP de hasta 5 MB en el bucket privado `nego-clinic-branding`. El formulario conserva la imagen local hasta Guardar; la subida usa una ruta nueva por imagen en la carpeta clínica/usuario y no permite sobrescrituras. Los reintentos de la misma selección usan la misma ruta. Después se valida la existencia y tipo/tamaño del objeto antes de asociarlo a la clínica. Solo se guardan rutas, nunca URLs públicas, URLs locales ni el contenido base64.

Las imágenes guardadas se descargan con la sesión autenticada y se visualizan mediante URLs locales liberadas al cambiar o cerrar la sesión de clínica. Si falla su descarga se muestra un aviso y se conserva su asociación al guardar otros datos. Subida y vista previa se verifican en web; el selector nativo permanece pendiente.

Quitar y guardar desasocia la imagen. Los objetos anteriores y las subidas que quedaron sin asociar se conservan privados; no se eliminan desde clientes para evitar borrar una imagen utilizada por otra edición. Su limpieza administrativa queda fuera de este paso. No se suben automáticamente imágenes temporales de otras sesiones.

## Verificar

`npm run test:patients`, TypeScript y ESLint. Después de aplicar el SQL: guardar datos y horarios, subir logo/portada, recargar, quitar una imagen, comprobar un conflicto entre dos editores y verificar lectura sin edición desde otro miembro. El SQL comprueba metadatos y permisos; la entrega binaria real de Storage se prueba con una imagen desde la aplicación.

Verificación local realizada: 74 pruebas aprobadas, TypeScript y ESLint sin errores. Navegador aislado con respuestas simuladas: guardado y recarga de contactos/horarios/preferencias, logo y portada privados, doble clic y respuesta perdida sin duplicar imágenes o revisión, eliminación de la asociación del logo, imagen no disponible sin perder la portada al guardar otros datos, conflicto conservando el borrador, recarga sin perder la ruta y miembro en modo de solo lectura. No se modificaron clínicas ni imágenes reales. La migración y las 24 comprobaciones PostgreSQL quedan pendientes de ejecución en Supabase.
