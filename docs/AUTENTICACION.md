# Acceso con Supabase

## Implementado

- Inicio de sesión real por correo y contraseña mediante `signInWithPassword`.
- Registro por correo desde «Crear cuenta», con confirmación de contraseña y mensajes de Supabase en español.
- Restauración de sesión al abrir la app. Las sesiones recuperadas del almacenamiento se validan con `getUser`.
- Rutas de `(app)` que redirigen al login si falta sesión; durante la comprobación no se monta el contenido de la clínica.
- «Recordarme»: almacenamiento persistente en web; al desmarcarlo, la sesión queda en la pestaña actual. En nativo, AsyncStorage o memoria según la selección.
- Cierre de la sesión actual con Supabase (`scope: local`). No cierra otros dispositivos.
- El estado temporal de la clínica se desmonta al salir y se reinicia al cambiar de usuario.
- El nombre, correo e identificador inicial del perfil proceden de Auth, sin otorgar roles desde `user_metadata`.
- Formulario web y formulario nativo; Google y recuperación de contraseña siguen pendientes.

## Configuración necesaria en el proyecto

En Supabase → Authentication:

1. Habilitar Email y permitir el registro si se va a usar «Crear cuenta».
2. En URL Configuration, incluir `http://localhost:8081/` como redirect URL para desarrollo. Para producción, añadir el dominio real y configurar Site URL.
3. Mantener la confirmación de correo y configurar SMTP según las necesidades del proyecto. Las opciones de confirmación y envío las decide Supabase; la app no las desactiva.

El registro usa como `emailRedirectTo` el origen de la web. Una URL no autorizada en Supabase puede ser sustituida por su Site URL. La app también informa cuando el correo aún no está confirmado.

## Primer usuario

Abrir el login → Crear cuenta → introducir correo y contraseña → confirmar el correo si el proyecto lo exige → iniciar sesión.

Otra opción para desarrollo es crear el usuario manualmente en Authentication → Users. No poner contraseñas ni claves secretas en archivos del repositorio.

## Alcance

La autenticación es real; los pacientes, citas, permisos de clínica y demás registros de la aplicación siguen siendo datos de demo en memoria. El guardado de datos y la autorización por clínica requieren las próximas migraciones y políticas RLS. La protección de navegación no sustituye a RLS.

## Validación local

```sh
npm run test:auth
npm run test:supabase
npm run supabase:check
npx tsc --noEmit
```

Las pruebas unitarias cubren validaciones, errores seguros, persistencia por pestaña/dispositivo y separación de identidad. No crean usuarios ni envían correos. Un registro completo con correo real se valida por el propietario usando su propia cuenta; no se usan contraseñas de usuario en pruebas automatizadas.

## Configuración inicial de una clínica · actualización 027

Después de verificar el acceso, una cuenta sin clínica completa dos pasos: nombre, teléfono opcional y cargo; después nombre de la clínica, país y moneda de trabajo. El país se sugiere desde la zona horaria del dispositivo o su configuración regional y puede corregirse. La zona horaria se detecta de nuevo al guardar, sin asumir un país cuando falla la detección.

La moneda usa el catálogo existente: USD, VES, BOB y EUR. La elegida se usa por defecto en servicios y presupuestos nuevos; no cambia las monedas de los registros existentes. El cargo es descriptivo: el creador siempre conserva la administración. Odontólogo y Ambos permiten asignarle citas; Administrador no lo marca como profesional asistencial.

Activación: ejecutar `supabase/migrations/202612110027_clinic_onboarding.sql` después de las migraciones anteriores. Añade país, moneda, cargo y fecha de configuración a la clínica y una RPC que guarda perfil, clínica y ficha del creador en una única transacción. La identidad procede de auth.uid(), no de parámetros del cliente. Los reintentos devuelven la clínica creada sin sobrescribir cambios posteriores. Las clínicas existentes conservan su acceso y una moneda inicial USD si todavía no disponen de esa preferencia.

Después, ejecutar `supabase/test-clinic-onboarding.sql`. La prueba crea dos usuarios temporales dentro de una subtransacción, verifica diez casos de validación, persistencia, reintento y aislamiento, y revierte todos los cambios. No envía correos ni crea cuentas permanentes.

Verificación realizada: 29 pruebas locales del modelo de inicio, servicios, finanzas y perfil; TypeScript y ESLint; exportación Android, iOS y web. La migración y la prueba SQL se ejecutaron correctamente en PostgreSQL local aislado (PGlite, con el esquema base y las dependencias de perfil/equipo necesarias). Vista web aislada a 390 px: ambos pasos, país, sugerencia BOB para Bolivia, datos conservados y envío simulado sin desbordamiento. Esa vista usa iconos simples de prueba; el bundle de producción conserva Ionicons. No se aplicó la migración en el proyecto remoto ni se creó una clínica real durante estas comprobaciones.
