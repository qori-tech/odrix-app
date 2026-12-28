# Equipo · fase 015

Después de aplicar la fase 014, ejecuta en Supabase → SQL Editor:

1. `supabase/migrations/202612030015_clinic_team.sql`
2. `supabase/test-team-isolation.sql`, completo. Requiere dos cuentas existentes con correo confirmado en Authentication.

Resultado esperado: `Clinic team RLS tests passed: 26 checks. Fixture writes rolled back.` No se crean usuarios de Auth ni se envían correos. La migración y la prueba SQL requieren ejecución en tu proyecto; las pruebas locales no las sustituyen.

Equipo consulta las membresías reales de la clínica. Los ocho perfiles de demostración dejan de aparecer; no se copian a la base de datos. Los miembros existentes se incorporan al directorio con el nombre disponible en su perfil, correo de la cuenta, estado Ausente y «Puede atender citas» desactivado. Los miembros de clínicas creadas después de esta migración también aparecen, aunque su ficha de directorio todavía no exista; su primera edición guarda la ficha con revisión 1.

El propietario puede añadir una **cuenta ya registrada y confirmada**, usando su correo exacto y eligiendo un rol. El CTA «Añadir con acceso» concede la membresía al guardar. No crea cuentas, contraseñas ni invitaciones. La nueva membresía, el directorio y su registro de auditoría se crean en una sola transacción. La solicitud mantiene un UUID para reintentar sin duplicar el alta ni cambiar permisos si la primera respuesta se pierde. Si se modifica una solicitud ya guardada, se rechaza y se pide recargar.

El propietario y los miembros con permiso real `equipo` pueden editar nombre, especialidad/cargo, teléfono, disponibilidad y atención de citas. Solo el propietario puede editar su propia ficha; un gestor de equipo no puede cambiar la del propietario. Editar el directorio no modifica el correo de inicio de sesión, la cuenta de Auth, el rol ni los permisos. Las asignaciones se gestionan en Configuración → Roles y permisos. Un gestor de equipo no puede añadir cuentas ni otorgar acceso.

Todos los miembros pueden consultar el directorio de su clínica. El servidor comprueba cada operación. Las tablas de directorio y auditoría tienen RLS; las escrituras directas están revocadas. Las revisiones evitan sobrescribir ediciones simultáneas. Los cambios se registran en `clinic_team_events`; los registros de solicitudes no son accesibles desde el cliente. No hay borrado de miembros en esta fase.

La disponibilidad se indica manualmente, no se deduce de la sesión del usuario. Los selectores de nuevas citas usan profesionales reales con «Puede atender citas» activado; la agenda se conecta en la [fase 016](AGENDA-SUPABASE.md). Los avatares de la cabecera y los nombres en el panel de roles usan el directorio. Las cifras de pacientes asignados y citas de hoy se conectan en la [fase 026 de estadísticas](ESTADISTICAS-EQUIPO-SUPABASE.md), con la migración 023 y permisos independientes. La asignación de pacientes mantiene su comportamiento anterior.

Si falla la lectura, se muestra el error y se bloquean las escrituras. Usa **Recargar equipo**. Una escritura fallida conserva el formulario; ante un conflicto, ciérralo y recarga antes de editar de nuevo. Tras añadir una cuenta se recargan los miembros del panel de roles. Los permisos visibles en sesiones ajenas requieren recargar la aplicación, como en la fase 014.

Validación local: 92 pruebas de modelos y regresión, TypeScript y ESLint de los archivos modificados. Navegador en contextos aislados con Auth/fetch simulados: alta con respuesta perdida y reintento sin duplicación, edición sin modificar correo ni rol, persistencia tras recargar, conflicto conservando borrador, recuperación de lectura, modo de solo lectura y restricciones del gestor de equipo. Sin errores de consola ni escrituras remotas reales. Las pruebas de PostgreSQL quedan pendientes de ejecución en Supabase.
