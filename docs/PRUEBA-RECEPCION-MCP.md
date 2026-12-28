# Comprobación real de Recepción con Chrome MCP

Fecha: 5 de diciembre de 2026. App en localhost:8081 y Supabase real.

El usuario inició sesión personalmente en un contexto separado de Chrome MCP. Auth verificó la identidad. La cuenta pertenece a dos clínicas: es propietaria de una y miembro con rol **Recepción** en **aaa**. Todas las comprobaciones siguientes se dirigieron a aaa, donde no es propietaria. Permisos efectivos: `agenda`, `pacientes`, `pagos`.

## Resultados observados

| Comprobación | Resultado |
| --- | --- |
| Contactos de pacientes de aaa | Lectura permitida, HTTP 200. |
| Agenda | Página y formulario de Nueva cita accesibles; no se guardó una cita. |
| Nuevo paciente | Botón habilitado; no se creó ningún paciente. |
| Ficha del paciente | Solo Datos generales y Presupuestos y pagos en su navegación. |
| Pagos | `get_patient_budgets`: HTTP 200; Nuevo presupuesto disponible. No se registraron importes. |
| Tratamientos por navegación directa | Mensaje de falta de acceso clínico, sin Nuevo tratamiento. |
| Antecedentes, planes, sesiones, documentos y consentimientos por RPC directo | Los cinco RPC devolvieron HTTP 403 / SQLSTATE 42501. |
| Escritura de antecedentes con ID ficticio | HTTP 403 / 42501 y mensaje de la comprobación de permiso clínico, antes de consultar el paciente. |
| Equipo | Invitar deshabilitado; Editar miembro deshabilitado; Retirar miembro ausente; panel de invitaciones ausente. |
| Editar rol con payload idéntico al actual | HTTP 403 / 42501. |
| Retirar miembro con objetivo ficticio | HTTP 403 / 42501. La función 026 existe en el proyecto remoto. |
| Configuración | Lectura permitida, texto Solo lectura y Guardar cambios deshabilitado. |
| Crear/editar/asignar roles desde Configuración | Controles deshabilitados. |
| Guardar configuración con sus valores actuales | HTTP 403 / 42501. |

## Alcance y límites

Las pruebas se hicieron con la sesión real de Recepción y la misma clave pública que usa la app; sin claves administrativas ni sesiones simuladas. Las peticiones administrativas fueron negativas: un objetivo ficticio para retirar, un rol sin cambios y la configuración con los mismos valores. Ninguna fue autorizada por el servidor. No se crearon, editaron ni eliminaron datos clínicos, citas, pagos o accesos. No se enviaron correos.

Esto valida las lecturas, los formularios y las denegaciones descritas. No certifica el guardado completo de citas, pacientes o pagos: ese recorrido necesita una prueba controlada de escritura separada. Tampoco sustituye los scripts completos de aislamiento entre clínicas.

Los HTTP 403 observados en la consola durante los probes son las denegaciones esperadas de las peticiones de prueba.

## Detalle visual pendiente

La barra lateral y la búsqueda aún muestran secciones sin permisos de edición o sin acceso clínico, aunque la pantalla/RPC impide usarlas. El Kanban también muestra Ver historial, pero al abrirlo la ficha limita sus secciones a lo autorizado. Conviene adaptar esas etiquetas y enlaces al rol para evitar confusión. No se modificó el código de permisos durante esta comprobación.
