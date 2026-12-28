# WhatsApp · preparación de la conexión

El usuario eligió inicialmente WhatsApp como primer canal externo y confirmó que todavía no tiene configurada la API en Meta. Tras un error de creación del número de prueba en Meta, pidió dejar WhatsApp para después. El canal sigue aplazado y no está conectado. La selección de WhatsApp en las preferencias solo guarda la intención de envío; no demuestra que se haya enviado un recordatorio.

## Primer paso en Meta

1. Abre [Mis aplicaciones](https://developers.facebook.com/apps/) y crea una aplicación.
2. Selecciona el caso de uso **Connect with customers through WhatsApp** y el portafolio empresarial.
3. En el inicio rápido de WhatsApp, entra en **Start using the API / API Setup** y vincula o crea la cuenta de WhatsApp Business que indique el panel.
4. Conserva el identificador del número y el de la cuenta empresarial. Los tokens se configurarán como secretos del servidor, no en la app ni en el chat.

Guía oficial consultada: [WhatsApp Cloud API Get Started](https://developers.facebook.com/documentation/business-messaging/whatsapp/get-started).

## Trabajo pendiente de integración

- Identificar la cuenta/número de Meta que corresponderá a la clínica. Mantener el aislamiento entre clínicas también en credenciales y remitentes.
- Configurar una plantilla aprobada para el recordatorio y su idioma. Preparar variables de clínica, fecha y hora sin incluir datos clínicos innecesarios.
- Añadir autorización y preferencia de WhatsApp por paciente, con un teléfono internacional válido. Los consentimientos clínicos existentes no sustituyen automáticamente esta preferencia.
- Crear una cola persistente con permisos, validación de preferencias, anticipación, cancelación/reprogramación y deduplicación por cita/destinatario/horario.
- Implementar el envío del lado del servidor con secretos, tratamiento de respuestas inciertas y estados de entrega. La app no tendrá tokens de Meta.
- Configurar y verificar el webhook antes de interpretar respuestas como confirmaciones de citas. Una aceptación del proveedor no equivale a entrega o lectura.
- Realizar una prueba con un destinatario de prueba indicado expresamente por el usuario antes de activar el flujo automático para pacientes.

No se han creado colas, funciones de envío ni tareas Cron de WhatsApp. Los trabajos de las fases 024/025 siguen siendo avisos internos únicamente. Tampoco se han enviado mensajes de prueba desde este proyecto.

Para los secretos de futuras funciones: [Supabase Edge Function Secrets](https://supabase.com/docs/guides/functions/secrets).
