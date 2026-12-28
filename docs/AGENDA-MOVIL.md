# Agenda movil

Ruta agenda.native.tsx exclusiva de Android/iOS. agenda.tsx de la web permanece sin modificaciones.

Calendario mensual compacto con la paleta blanca, violeta y lavanda de la web. Seleccion de dia, hoy, cambio de mes y puntos por estado de citas. Debajo se muestra la lista cronologica del dia seleccionado con paciente, motivo, profesional, horario y estado. Filtros plegables por estado y lista desplazable.

El boton + del dia y el acceso /agenda?crear=1 utilizan AppointmentModal y las funciones existentes saveAppointment/cancelAppointment. Abrir una cita conserva detalle, edicion y cancelacion. Las mutaciones siguen validando permisos, conflictos y horarios mediante los servicios existentes; no se cambian repositorios ni Supabase.

Los enlaces con fecha desde avisos siguen seleccionando el dia solicitado. Hoy usa la zona horaria de la clinica. Las transiciones de mes conservan el dia cuando existe y lo ajustan al ultimo dia cuando es necesario.

## Verificacion

TypeScript y ESLint correctos. Doce pruebas locales de calendario y dashboard correctas, incluyendo febrero bisiesto, semanas completas, cambio de anio y fecha civil por zona horaria. Exportaciones Android, iOS y web correctas.

Vista previa con citas ficticias aisladas en 390 x 844 y 320 x 568: cambio de mes, dia, filtro, fecha del boton crear y scroll comprobados sin errores de consola. No se han creado, editado ni cancelado citas reales durante la revision. Falta probar esos flujos en Expo Go con sesion autenticada.
