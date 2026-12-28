# Revisión de cuenta y diseño

Fecha: 16 de noviembre de 2026. Alcance: versión web de demostración; Bot excluido por solicitud del usuario.

Documento histórico. El estado actual conectado a Supabase y la última validación técnica están en [REVISION-INTEGRACION.md](REVISION-INTEGRACION.md).

## Cambios

- Cuenta: perfil y preferencias con guardado, validación y descarte de cambios.
- Apariencia clara, oscura o según el sistema. Se aplica al guardar y se conserva al navegar.
- Paleta compartida en pantallas, formularios, indicadores y ventanas emergentes; la versión nativa mantiene los colores claros.
- Idioma disponible: español. Se retiró la selección ficticia de inglés y portugués.
- Seguridad: se retiraron el botón inactivo y la fecha ficticia de cambio de contraseña. El cambio real requiere autenticación.
- Navegación móvil desplegable; barra compacta por defecto en tableta.
- Cabeceras que ajustan sus acciones al ancho disponible.
- Formularios y paneles que se contraen sin desbordarse. Se corrigió el espacio vertical sobrante del nombre en Mi cuenta.
- Inicio con desplazamiento vertical; las columnas del dashboard pueden terminar a la misma altura.
- Reinicio del desplazamiento vertical al cambiar de pantalla.
- Promoción de app móvil minimizada inicialmente; continúa disponible como botón flotante.
- Validaciones de presupuestos y abonos anunciadas como alertas accesibles.

## Comprobaciones realizadas

- [x] Siete pantallas: inicio, agenda, pacientes, tratamientos, equipo, configuración y cuenta.
- [x] Anchos de 320, 390, 768, 1366 y 1920 px. La página no desborda horizontalmente; calendario, Kanban y pestañas mantienen su desplazamiento propio cuando corresponde.
- [x] Cinco pestañas de Configuración a 320 px.
- [x] Menú móvil: abrir, navegar y cerrar.
- [x] Cuenta: rechazo de correo inválido, descarte y conservación del teléfono y tema al navegar.
- [x] Apariencia del sistema: cambio entre colores claros y oscuros al emular la preferencia del navegador.
- [x] Ficha del paciente: apertura de sus nueve secciones con tema oscuro.
- [x] Crear un paciente, un plan y una atención de evolución.
- [x] Crear presupuesto aprobado, registrar abono de 40 USD y mostrar saldo de 60 USD sobre total de 100 USD. El formulario impide un abono de 150 USD sobre saldo de 100 USD.
- [x] Crear, editar y cancelar una cita desde el acceso de cabecera.
- [x] Sin errores de consola en los recorridos comprobados.
- [x] `npx tsc --noEmit`.
- [x] `npx eslint src/components src/app`.
- [x] `npx expo export --platform web`: compilación estática correcta en `dist`.

## Límites de esta revisión

Los datos y preferencias permanecen en memoria y se reinician al recargar. Esta revisión no conecta base de datos, autenticación, permisos efectivos, envíos automáticos, cobros ni descarga de aplicación. Otros idiomas y Bot quedan pendientes. No se ejecutaron pruebas en dispositivos nativos.
