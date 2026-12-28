# Navegacion movil

Menu inferior exclusivo de Android/iOS, inspirado en la referencia: barra flotante clara, iconos con etiqueta y boton central violeta #6D5DFB, como la web.

## Accesos

- Inicio: /dashboard.
- Chat: /bot (pantalla existente pendiente de configurar el asistente).
- +: abre un panel con Agenda, Pacientes, Tratamientos, Equipo y Configuracion. Nueva cita abre /agenda?crear=1 y solo aparece con canManageAgenda.
- Actividad: abre ClinicInboxPanel con los avisos reales de la cuenta y su contador de no leidos. Reutiliza carga y acciones existentes.
- Cuenta: /cuenta.

El Stack nativo permanece dentro de ClinicAccessGate y ClinicProvider. La barra ocupa espacio propio, respeta la zona segura inferior y se oculta con el teclado. No se muestran datos privados antes de validar la sesion y la clinica. La rama web del layout mantiene su estructura anterior.

## Validacion

TypeScript y ESLint correctos. Vista previa aislada del componente sin datos reales en 390 x 844 y 320 x 568: seleccion de las cuatro pestañas y boton central correctos, sin errores de consola. Exportacion Android, iOS y web verificada. La comprobacion visual usa React Native Web y callbacks simulados; falta revisar en Expo Go la navegacion con una sesion autenticada, los avisos, teclado y zonas seguras reales.

Fondo de las pantallas del Stack nativo fijado a #F8F9FC para evitar que el tema oscuro del telefono produzca texto oscuro sobre fondo negro.
