# Pantallas móviles

El diseño móvil de Pacientes, Tratamientos, Equipo, Cuenta, Configuración y Chat sigue el dashboard y calendario: fondo claro, superficies blancas, acentos violeta y lavanda, controles compactos y áreas táctiles de al menos 44 puntos.

- Pacientes usa una lista de tarjetas con búsqueda, filtros y accesos a ficha, historial y cambios de etapa.
- Equipo muestra tarjetas compactas con disponibilidad y métricas reales. Conserva invitaciones, edición y retirada según permisos.
- Tratamientos mantiene sus acciones y usa filtros desplazables y formularios adaptados.
- Cuenta y Configuración organizan las tarjetas y campos en una columna. Las preferencias de agenda distribuyen sus controles para pantallas pequeñas.
- Chat muestra su estado pendiente y accesos a los módulos; no simula un servicio conectado.
- Los formularios de pacientes, miembros y ficha clínica tienen espacios, tipografía y controles ajustados para móvil.

Las variantes nativas y las adaptaciones condicionales conservan el diseño web y los servicios y permisos existentes. Las fotos y la portada se muestran en móvil; su carga sigue disponible desde la web.

## Verificación

TypeScript, ESLint y exportación de producción Android, iOS y web correctos. Vista previa aislada con datos ficticios en 390 × 844 y 320 × 568, sin desbordamiento horizontal ni errores de consola. Se comprobaron filtros, accesos a ficha e historial, cambio de etapa simulado y navegación desde Chat. No se modificaron datos clínicos reales.

Pendiente: comprobación en un teléfono con Expo Go y sesión autenticada. La vista previa no sustituye esa prueba.

## Apariencia en Android

Claro, Oscuro y Sistema están habilitados en Cuenta → Apariencia. La selección se conserva mediante el perfil existente y se aplica al guardar. El proveedor nativo resuelve la preferencia del usuario y los cambios del sistema, y adapta navegación, barra de estado, pantallas, formularios y ficha clínica. Las adaptaciones de color son inactivas en web.

Verificación: 16 pruebas locales de preferencias, persistencia de perfil y contraste correctas; TypeScript y ESLint correctos; exportación Android correcta. Pendiente comprobar el cambio en un dispositivo Android con sesión autenticada.

## Navegaci?n inferior

Orden m?vil: Inicio, Calendario, bot?n +, Chat y Cuenta. Calendario abre Agenda y se marca como activo en esa ruta. El bot?n + conserva las acciones y accesos del espacio de trabajo. Actividad se consulta desde la campana superior, sin duplicarla en la barra inferior. Verificaci?n: TypeScript y ESLint correctos.

## Mi cuenta en móvil

Vista específica para móvil con una tarjeta compacta de identidad y tres secciones: Perfil, Avisos y Acceso. Conserva edición de nombre y teléfono, preferencias de notificaciones, cambio de correo y contraseña, recarga y descarte. El guardado se muestra en una barra inferior cuando hay cambios, sin cubrir el contenido.

El icono de sol/luna de la cabecera alterna el tema guardado de inmediato. Guarda únicamente la preferencia sobre el perfil confirmado; conserva las otras ediciones locales y actualiza la URL de foto después de recargar el perfil. Claro, Oscuro y Sistema siguen disponibles en Apariencia con el guardado del formulario. El menú de cuenta mantiene los accesos y el cierre de sesión. La vista web conserva su presentación.

TypeScript, ESLint y 11 pruebas locales de perfil y tema correctos. La comprobación en Expo Go con sesión autenticada sigue pendiente.
Exportación de producción Android, iOS y web correcta tras el rediseño de Cuenta.

## Configuración en móvil

La entrada muestra categorías agrupadas: Clínica, Servicios, Agenda, Notificaciones, Permisos y Ayuda. Cada categoría abre un detalle con botón para volver; Android también vuelve a las categorías con su botón Atrás. Los borradores de clínica y notificaciones se conservan al navegar, con indicadores de cambios y guardado inferior contextual.

Clínica usa campos compactos y bloques desplegables para identidad visual y horarios. Los horarios permiten abrir/cerrar cada día y editar sus dos horas. Editar horarios desde Agenda abre ese bloque directamente. Notificaciones reduce avisos repetidos y mantiene el estado pendiente de correo y WhatsApp. Se reutilizan catálogo, preferencias, validaciones, persistencia y controles de acceso existentes. La vista web conserva su disposición.

Verificación: TypeScript y ESLint correctos, 12 pruebas locales de configuración y tema correctas, exportación Android/iOS/web correcta. Vista previa aislada de 320 × 568 con datos ficticios: categorías, regreso, desplegable, activación de un día y campos sin desbordamiento. Esta vista previa no verifica las integraciones ni sustituye la revisión en Expo Go con sesión real.
Color en Configuración móvil: cabecera violeta con texto blanco, grupos y formularios lavanda, iconos sobre violeta y campos de hora blancos. Usa tokens compartidos y la adaptación existente del modo oscuro; la vista web conserva sus colores.

## Adjuntos clínicos en móvil

La ficha incorpora Cámara y Galería en las sesiones, y Cámara, Galería y Archivos en documentos. Admite JPG, PNG, WEBP y PDF de hasta 20 MB, con un máximo de diez selecciones por tanda. Las fotos HEIC/HEIF elegidas desde la galería se convierten a JPEG sin redimensionar. Cámara solicita su permiso al usarla; no se solicita micrófono. Cancelar vuelve a la ficha sin iniciar una subida.

Las subidas conservan las reservas, claves de reintento y finalización de Supabase. El lector nativo usa ArrayBuffer desde un archivo temporal propio; la web conserva sus blob URLs y su lector anterior. Se verifican tamaño y cabecera del archivo en móvil.

Las imágenes privadas se consultan y amplían dentro de la app. Los PDF se abren mediante el visor del sistema disponible. Guardar permite elegir una carpeta y Compartir abre la hoja nativa. Ambas acciones son explícitas. Si no hay un visor PDF, se ofrece usar Guardar o Compartir.

Los archivos siguen en buckets privados: se valida la clínica activa, estado y ruta del registro, y se solicita una URL firmada de 60 segundos mediante el usuario autenticado y las políticas existentes. Esa URL no se comparte; se usa una copia local temporal. Las copias privadas se limpian al cerrar, salir de la ficha o pasar a segundo plano; una operación del sistema conserva su archivo mientras lo necesita y durante un margen posterior. Los restos temporales se eliminan al iniciar de nuevo el proceso. Las copias que el usuario guarda fuera de la app no se eliminan.

No requiere nuevas tablas ni migraciones. Las variantes nativas conservan el comportamiento web. Los cambios se limitan a adjuntos clínicos; cargar la foto de perfil y la identidad de la clínica permanece como trabajo separado.

Verificación: 26 pruebas locales de modelos, transferencias, rutas privadas y vida de archivos temporales correctas; TypeScript, ESLint de archivos modificados y comprobación de dependencias correctos. La apertura de selectores, permisos, visores PDF, guardado en carpetas y carga/descarga con una sesión real requieren comprobación en un dispositivo.

Prueba manual: Pacientes → ficha → Sesiones y evolución → una sesión guardada → Cámara/Galería; después Archivos y fotos → adjuntar PDF → Consultar → Abrir/Guardar. Verificar recarga, cancelación, permiso de cámara denegado, reintento de subida y ausencia de acceso desde Recepción u otra clínica. En una app APK ya instalada hay que generar una nueva compilación para incluir los módulos añadidos; los módulos también están disponibles en Expo Go compatible con SDK 58.
Exportación final de producción Android, iOS y web correcta para los adjuntos clínicos móviles.

## Enlaces de cuenta en móvil

Recuperación de contraseña, confirmación de registro y cambio de correo usan destinos propios de la app. Las pantallas nativas verifican el código PKCE o el hash de un solo uso con Supabase antes de permitir continuar. Recuperación exige un verificador marcado como recuperación; no basta con modificar el tipo del enlace. Abrir dos veces un callback comparte la operación en curso. Una invitación no sustituye una cuenta activa diferente sin pedir cambiar de cuenta.

El generador de enlaces nativo ya no depende de EXPO_PUBLIC_AUTH_WEB_URL ni de localhost. Los enlaces web conservan sus destinos. Los retos PKCE nativos de las solicitudes Auth usan SHA-256; el adaptador no modifica solicitudes REST, Storage ni otros orígenes.

En Supabase → Authentication → URL Configuration → Redirect URLs, añadir sin borrar las actuales:

```text
negoapp://restablecer-clave
negoapp://confirmar-correo
negoapp://confirmar-cuenta
negoapp://aceptar-invitacion**
```

Conservar además `negoapp://acceso-google` para Google. No modificar Site URL ni APP_WEB_URL para este cambio. Las plantillas predeterminadas de recuperación, cambio de correo y registro usan ConfirmationURL y respetan el destino solicitado. Si una plantilla propia tiene localhost escrito directamente, restaurar el enlace `{{ .ConfirmationURL }}`. Para invitaciones, desplegar la función actualizada y aplicar el bloque de dos botones de `INVITACIONES-EQUIPO-SUPABASE.md`.

Se necesita una compilación propia Android/iOS para registrar `negoapp`; Expo Go muestra una explicación antes de solicitar un enlace que no puede recibir. PKCE requiere abrir el correo en el mismo dispositivo y conservar la instalación donde se solicitó; con Recordarme desactivado, cerrar por completo el proceso puede perder el verificador y obligar a solicitar otro enlace.

Pruebas manuales pendientes: solicitar recuperación y guardar contraseña; confirmar un registro nuevo; confirmar ambos correos cuando Supabase exige confirmación doble; recibir una invitación nueva, definir contraseña y aceptar; repetir con sesión de otra cuenta y con enlace vencido. Comprobar app cerrada y abierta. No se han probado estos retornos en un teléfono ni se han aplicado automáticamente los cambios del panel o la plantilla.

Verificación local: 58 pruebas de autenticación, enlaces móviles e invitaciones correctas con respuestas simuladas, sin enviar correos ni crear usuarios. TypeScript y ESLint de los archivos modificados correctos.

Exportación de producción Android, iOS y web correcta para los enlaces de cuenta. Si el cambio de correo vuelve con una sesión ya abierta, se consulta el usuario actual en Auth en vez de adoptar la sesión del código; la pantalla comprueba si el correo sigue pendiente antes de anunciar el cambio.
