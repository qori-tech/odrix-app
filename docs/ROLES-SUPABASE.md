# Roles y asignación de accesos · fase 014

Después de la fase 013, ejecuta en el SQL Editor:

1. `supabase/migrations/202612020014_clinic_roles.sql`
2. `supabase/test-roles-isolation.sql`, completo, con dos usuarios registrados en Auth.

Resultado esperado: `Clinic roles RLS tests passed: 29 checks. Fixture writes rolled back.` La prueba revierte sus datos de ejemplo y no crea cuentas ni envía correos. La migración y la prueba requieren ejecución en tu proyecto de Supabase; no se han ejecutado desde el entorno local.

Configuración → Roles y permisos consulta los roles y las membresías reales de la clínica, sin asignarlos al equipo de demostración. El propietario puede crear y editar roles, guardar permisos y asignar un rol a miembros existentes. Los otros miembros pueden consultar; los permisos `equipo` o `configuracion` no permiten elevar accesos. La cuenta del propietario y el rol vinculado a ella están protegidos. No hay borrado de roles ni eliminación de membresías en esta fase.

Los cambios se comprueban en el servidor y se auditan en `clinic_access_events`, visible solo para el propietario. Las mutaciones directas de las tablas de roles y membresías quedan revocadas. `create_clinic` sigue creando sus roles y membresía inicial dentro de su transacción protegida. Las revisiones evitan sobrescribir cambios simultáneos y los reintentos exactos no crean registros de auditoría duplicados.

Si falla una escritura, el formulario conserva sus datos. Ante un conflicto, cierra el formulario y usa **Descartar y recargar roles**. La lectura fallida muestra un error y bloquea las escrituras; no se sustituye por roles de ejemplo. Los nombres provienen de `profiles.full_name`; si están vacíos se muestra Propietario o Miembro junto a un identificador. Los servicios no consultan correos de cuentas ajenas.

Los permisos se aplican a las siguientes peticiones a Supabase. El usuario afectado debe recargar la aplicación para actualizar los controles visibles y la información ya cargada en su sesión. No hay sincronización de permisos en tiempo real. Los módulos todavía en demostración no obtienen seguridad de servidor hasta su migración.

La fase 014 no crea usuarios ni invitaciones. El alta y la edición del equipo se conectan en la [fase 015](EQUIPO-SUPABASE.md), que sustituye el directorio de demostración. Para probar las asignaciones de roles, usa cuentas que ya sean miembros de la clínica.

Validación local: 86 pruebas de modelos y regresión, TypeScript y ESLint de los archivos modificados. Navegador en contextos aislados con Auth/fetch simulados: creación, respuesta perdida y reintento sin duplicación, permisos, asignación, protección del propietario, miembro de solo lectura, persistencia tras recargar, conflicto conservando borrador y recuperación de lectura fallida. Sin errores de consola ni escrituras remotas. La prueba SQL de aislamiento se ejecuta por separado en Supabase.
