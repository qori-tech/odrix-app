# Preferencias de notificaciones de la clínica · fase 022

La generación de avisos internos para la campana se añadió después en [fase 023](BANDEJA-SUPABASE.md). Los envíos externos y las tareas programadas continúan pendientes.

Ejecuta en Supabase → SQL Editor, después de la migración 018 de Mi cuenta:

1. `supabase/migrations/202612030019_clinic_notification_settings.sql`
2. `supabase/test-notifications-isolation.sql`, como una sentencia completa, con dos cuentas registradas existentes en Auth.

Resultado esperado: `Clinic notification RLS tests passed: 33 checks. Fixture changes rolled back.` La prueba crea clínicas y roles temporales dentro de una subtransacción y revierte todos sus cambios. No crea usuarios, no modifica las preferencias reales de tus clínicas y no envía mensajes. La ejecución real de la migración y la prueba SQL queda pendiente en tu proyecto.

Las fases de contraseñas, correo y Google no necesitaron SQL; por eso esta fase usa el archivo de migración 019.

## Qué guarda

Configuración → Notificaciones conserva los canales de recordatorio, la anticipación del aviso, los eventos internos, las reglas de confirmación y su plazo. Las opciones se guardan por clínica en `clinic_notification_settings`, separadas de los datos, horarios y catálogo de servicios. Sus revisiones están en `clinic_notification_versions` e incluyen el usuario que realizó el cambio y la fecha del servidor.

Esta configuración es independiente de las cuatro preferencias personales de Mi cuenta, que siguen guardándose en `profiles` para cada usuario.

**Guardar estas preferencias no envía correo ni WhatsApp, no genera notificaciones internas ni cambia automáticamente el estado de una cita.** La pantalla lo indica. Los envíos, las credenciales de proveedores, los trabajos programados, las respuestas de pacientes y las comprobaciones de consentimiento son fases posteriores. Las citas pendientes mostradas en la pantalla siguen procediendo de la agenda guardada y sus permisos existentes.

## Acceso y validación

Solo el propietario y los miembros con permiso de Configuración pueden leer o modificar las preferencias y consultar sus versiones. RLS restringe la lectura; las escrituras directas a ambas tablas se bloquean para el cliente y el guardado pasa por un RPC que verifica la identidad y el permiso. Ser miembro sin ese permiso no basta. El servidor vuelve a comprobar el permiso tras adquirir el bloqueo de la clínica.

La lectura de una clínica sin preferencias guardadas devuelve los valores iniciales existentes en el diseño y revisión 0, sin escribirlos. La primera modificación guardada crea la revisión 1. No se muestran controles editables mientras la lectura no haya terminado ni se usan valores iniciales para aparentar una configuración consultada. Una migración ausente muestra un aviso específico y no bloquea otras pantallas de la aplicación.

La validación en TypeScript y PostgreSQL exige exactamente las claves conocidas, grupos de booleanos y plazos de las opciones de la interfaz. Si se solicita confirmación debe estar activo correo o WhatsApp; confirmar por WhatsApp exige ese canal. El plazo para confirmar no puede ser anterior al envío del recordatorio. Con la solicitud de confirmación desactivada, los valores de sus reglas secundarias quedan guardados sin aplicarse.

El guardado usa una revisión esperada y serializa las escrituras de la clínica. Un reintento idéntico después de perder la respuesta devuelve la revisión existente y no duplica el historial. Un cambio diferente sobre una revisión antigua muestra conflicto y conserva el borrador. El actor y la clínica no se obtienen de campos editables del formulario.

## Formulario

El CTA Guardar cambios solo confirma éxito después de responder Supabase. Se bloquean controles y solicitudes duplicadas durante el guardado. Los errores conservan el borrador. Descartar cambios restaura la última consulta confirmada; Descartar y recargar preferencias consulta Supabase y reemplaza el borrador solo si la lectura tiene éxito. Una recarga fallida conserva la pantalla y el borrador, y bloquea el guardado hasta recuperarse.

El borrador está asociado al identificador de la clínica. La carga de notificaciones no sustituye el borrador independiente de datos u horarios de atención. Los perfiles sin permiso ven un aviso y no consultan este RPC ni muestran sus controles.

## Validación local

122 pruebas de modelos y regresión, TypeScript y ESLint de los archivos modificados. La autenticación conserva las 28 pruebas aprobadas en la fase anterior; no se modificó su código en esta fase.

En navegador aislado con Auth y RPC simulados se verificaron: primera carga, doble clic con una sola escritura, respuesta de guardado perdida con borrador conservado, reintento sin duplicar revisión ni historial, persistencia al recargar, conflicto entre pestañas, error de recarga con guardado bloqueado, recuperación con reemplazo explícito del borrador y ausencia de controles/consultas sin permiso. La prueba SQL de 33 comprobaciones y la persistencia en el proyecto real requieren ejecución en Supabase; estas pruebas locales no las sustituyen.

Tras aplicar ambos archivos, entra en Configuración → Notificaciones, cambia una preferencia, guarda, recarga la página y comprueba que se conserva. Puedes seguir usando la clínica antes de migrar; el módulo mostrará la migración pendiente al abrir esta pestaña.
