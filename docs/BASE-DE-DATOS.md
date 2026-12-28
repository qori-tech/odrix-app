# Base de clínicas y acceso

## Estado

Migración preparada en `supabase/migrations/202611220001_clinic_foundation.sql`.
El usuario confirmó que la migración se aplicó al proyecto remoto y que la
verificación estructural terminó correctamente el 22 de noviembre de 2026.
La prueba de aislamiento con cuentas autenticadas distintas sigue pendiente.
La clave publishable permite llamadas desde la app, pero no ejecutar DDL.

## Aplicar al proyecto

1. Abre https://supabase.com/dashboard/project/rchsnarvshhcsskiktpx/sql/new.
2. Copia y ejecuta el archivo completo de migración. La transacción aplica todo
   junto o revierte ante un error. Si ya hay tablas con estos nombres, detente y
   revisa su estructura: esta migración no elimina ni sobreescribe tablas existentes.
3. Ejecuta `supabase/verify-foundation.sql`. Solo revisa estructura y permisos.
4. No vuelvas a ejecutar la migración después de aplicarla con éxito. Los cambios
   futuros irán en otro archivo de migración.

No compartas contraseñas, claves secretas ni `service_role` en el chat o la app.

## Modelo

| Tabla | Contenido | Acceso |
| --- | --- | --- |
| profiles | Nombre y teléfono vinculados a Auth | Cada usuario ve y edita su perfil |
| clinics | Clínica, propietario y datos de contacto | Solo miembros; configuración según permiso |
| clinic_roles | Roles y permisos por clínica | Miembros consultan; propietario gestiona |
| clinic_memberships | Relación usuario, clínica y rol | Miembros consultan; propietario gestiona |

El correo y la contraseña siguen en Supabase Auth. No se duplican contraseñas.
Los IDs de usuario no se aceptan desde metadatos para autorizar operaciones.
Las claves foráneas compuestas impiden asignar un rol de otra clínica.
El cliente no puede cambiar propietario ni mover roles o miembros entre clínicas.
El propietario conserva acceso completo y no puede eliminar su propia membresía.
No hay eliminación de clínicas desde el cliente.

`create_clinic(name, timezone)` crea atómicamente clínica, cuatro roles y membresía
del propietario para la identidad autenticada. Repetirla devuelve su clínica
existente, evitando duplicados por doble envío. Por ahora se crea una clínica por
propietario desde este flujo; el modelo admite pertenecer a otras clínicas.
No crea clínicas automáticamente durante el registro o al abrir la app.

## Preparación en la app

`src/lib/clinic-repository.ts` incluye consultas de clínicas visibles, creación y
lectura de roles/membresías. Todas usan la sesión existente y están sujetas a RLS.
`ClinicAccessGate` consulta las clínicas al entrar, permite crear la primera y
elegir cuando hay varias. Una clínica existente se carga automáticamente si es la
única visible. Un fallo de consulta bloquea la entrada y ofrece reintento y cierre
de sesión; no concede acceso de demostración como alternativa. Los resultados
tardíos de consultas se descartan al desmontar el flujo o cambiar de usuario.
Los roles y las membresías se leen desde Supabase, pero la edición de permisos en
Configuración continúa siendo de demostración hasta conectar sus escrituras.
`ClinicProvider` usa el nombre y contacto inicial de la clínica seleccionada;
las demás configuraciones y los registros clínicos siguen en memoria.
No se suben datos de demostración a Supabase.

Validación de interfaz con respuestas simuladas en navegador aislado: creación,
nombre vacío, doble envío, carga de clínica existente, selección entre varias,
error con reintento y formulario móvil sin desbordamiento. No se crearon usuarios
ni clínicas reales durante esas pruebas. TypeScript y ESLint verificados.

## Validación pendiente antes de usar datos reales

Las comprobaciones estructurales no sustituyen las pruebas con sesiones reales:

- Usuario A crea clínica A; usuario B crea clínica B. Ninguno puede consultar,
  modificar roles ni insertar miembros en la clínica del otro, aunque conozca su UUID.
- Un miembro sin permisos no puede editar datos de la clínica ni su propio rol.
- El propietario puede asignar un rol de su clínica, pero no un rol de otra.
- Un usuario sin sesión no puede leer estas tablas ni crear clínicas.
- Repetir la creación devuelve la misma clínica sin duplicar roles o miembros.
- Perfil: un usuario no puede leer ni editar el de otra persona.

La gestión de invitaciones y la protección de tablas clínicas se implementarán en
sus siguientes migraciones. Los permisos de estas tablas no protegen los datos de
demostración que siguen en memoria. Antes de pacientes, separar acceso demográfico
y clínico según las funciones de cada miembro.

Referencias: [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security),
[datos de usuarios](https://supabase.com/docs/guides/auth/managing-user-data).
