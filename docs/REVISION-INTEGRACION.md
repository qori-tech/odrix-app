# Revisión técnica de integración

Fecha: 4 de diciembre de 2026. Aplicación web local con Supabase. Esta revisión sustituye, para el estado de integración, los límites históricos de `REVISION-DEMO.md`.

## Resultado verificado

- 146 pruebas de modelos clínicos, agenda, cuenta, configuración, directorio y avisos aprobadas.
- 28 pruebas de autenticación, contraseñas, cambio de correo y Google aprobadas.
- 10 pruebas de configuración y comprobación del cliente Supabase aprobadas.
- Total: 184 pruebas locales aprobadas.
- `npx tsc --noEmit`: correcto.
- `npm run lint`: correcto en el proyecto completo, sin errores ni advertencias ESLint.
- `npx expo export --platform web --output-dir dist/review --max-workers 2`: correcto. Salida de revisión local; no es una publicación.
- `npm run supabase:check`: REST y Auth reales accesibles con la configuración pública local. La consulta REST utiliza una tabla inexistente y límite cero; no consulta registros clínicos. No escribe ni aplica migraciones.

Se corrigió el único error encontrado por el lint completo, en `src/hooks/use-color-scheme.web.ts`: se sustituyó el cambio síncrono de estado durante un efecto por una suscripción a Appearance mediante `useSyncExternalStore`. Se mantiene el tema claro para HTML estático e hidratación inicial, y luego se adopta el tema del navegador. En la versión compilada, servida solo en localhost, se verificaron oscuro, recarga con oscuro y cambio a claro sin errores de consola.

Los avisos de Node sobre Type Stripping y `MODULE_TYPELESS_PACKAGE_JSON`, y los avisos de herramientas sobre NO_COLOR/FORCE_COLOR, no impidieron estas comprobaciones. No se modificó el tipo de módulos del proyecto ni se actualizaron dependencias durante esta revisión.

## Módulos conectados

Auth y Google; selección de clínica; pacientes y antecedentes; odontograma; tratamientos; sesiones, evolución y fotografías privadas; recordatorios manuales; documentos y consentimientos; presupuestos, abonos y deudas como registro interno; datos, horarios y servicios de clínica; roles y directorio; agenda; dashboard; perfil y preferencias; bandeja, avisos previos y resumen diario internos; estadísticas del equipo y próximas citas del paciente.

El usuario confirmó los pasos SQL entregados hasta la migración 024 y su prueba de 18 comprobaciones. Eso es una confirmación del usuario, no una ejecución ni inspección independiente del SQL remoto por el agente. No se usó una clave administrativa para revisar datos remotos. Las comprobaciones de interfaz de las últimas fases emplearon Auth/RPC simulados; sus detalles están en los documentos de cada módulo.

Las funciones Cron de avisos internos tienen archivos de activación separados. Su estado activo y el historial real deben revisarse en Supabase → Integrations → Cron; la comprobación HTTP de REST/Auth no inspecciona ni certifica esos trabajos.

## Pendientes separados del núcleo conectado

- **WhatsApp:** aplazado por petición del usuario. Meta no terminó de mostrar su número de prueba. No se registró el número personal del usuario como emisor, no hay proveedor conectado ni mensajes enviados desde el sistema.
- **Correo de recordatorios de citas:** pendiente de proveedor e integración. Esto es independiente de los correos de autenticación gestionados por Supabase.
- **Invitaciones a cuentas nuevas:** implementadas localmente con migración 025, función invite-team-member y pantalla de aceptación. Pendiente aplicar SQL, desplegar la función y configurar URL/plantilla/SMTP en Supabase. Guía: [INVITACIONES-EQUIPO-SUPABASE.md](INVITACIONES-EQUIPO-SUPABASE.md). El flujo anterior de vincular cuentas confirmadas se conserva.
- **Bot:** aplazado por el usuario.
- **Aplicación móvil distribuible:** no hay enlace de descarga publicado. La revisión de compilación y navegador de este documento cubre web, no pruebas en dispositivos nativos.
- **Publicación:** se continúa usando localhost. Antes de publicar se deben configurar dominio/hosting y URLs de retorno de Supabase/Google del entorno definitivo, y comprobar los flujos con sesiones reales en ese entorno. Esta revisión no desplegó la aplicación.

La corrección del tema no necesita SQL. La nueva funcionalidad de invitaciones sí requiere la migración 025 y su activación según la guía. Pruebas locales: 14 de equipo/invitaciones, TypeScript de la app y ESLint de los archivos modificados correctos. La prueba SQL de aislamiento está preparada, no ejecutada remotamente.

Revisión visual posterior: se corrigió la pérdida de contraste de superficies y estados en modo oscuro. Detalle y verificaciones en [CONTRASTE-MODO-OSCURO.md](CONTRASTE-MODO-OSCURO.md); incluye cinco pruebas de paleta adicionales y comprobación de Kanban, ficha y confirmación de paciente en escritorio y móvil.

- **Retirar miembros:** implementado localmente para el administrador propietario, con confirmación y conservación del historial. Requiere migración 026 después de 025. Guía: [RETIRAR-MIEMBRO-SUPABASE.md](RETIRAR-MIEMBRO-SUPABASE.md). Pruebas locales de equipo/retiro: 10 correctas. SQL de aislamiento preparado, sin ejecutar remotamente.
