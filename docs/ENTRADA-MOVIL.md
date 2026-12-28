# Entrada movil de Odrix

Presentacion general antes del login, exclusiva de la app movil. No se modificaron index.web.tsx ni _layout.web.tsx.

## Pantallas

1. Mas calma. Mas control. Organizacion de actividades e informacion.
2. Conecta a tu equipo. Coordinacion y trabajo compartido.
3. Haz espacio para crecer. Mas tiempo para el negocio.

Carrusel con avance animado automatico cada 60 segundos, indicadores, pausa/reanudacion y botones Continuar/Comenzar. El cambio automatico vuelve al inicio tras la tercera pantalla. Se detiene en segundo plano, al arrastrar y con movimiento reducido del sistema. Acceso directo al login disponible; sin boton Omitir. Titulos de 34 px (30 px en pantallas bajas) y subtitulos de 13 px. Se muestra la primera vez por dispositivo; Ver presentacion en el login permite volver. Preferencia local: nego.mobile.intro.v1. La autenticacion y las funciones existentes se conservan.

## Validacion

TypeScript y ESLint sin errores. Vista previa aislada con los componentes reales en 390 x 844 y 320 x 568: titulos, navegacion por botones, acceso al login y regreso a la presentacion comprobados antes del ajuste de temporizador. El ajuste posterior paso TypeScript, ESLint y exportacion Android; su animacion debe comprobarse en Expo Go. Exportacion Android validada. Falta prueba en dispositivo fisico; la vista previa usa React Native Web y no sustituye esa prueba.

## Imagen

Recurso: assets/images/mobile/onboarding-business.png
Generado con la herramienta integrada image_gen (sin CLI). Espacio de trabajo general, sin equipos odontologicos ni informacion clinica.

Prompt final:

Use case: photorealistic-natural. Asset type: full bleed portrait 9:16 background photograph for a general business organization mobile app. Editorial cinematic photograph of a person in casual charcoal clothing walking through a contemporary creative workspace, softly motion blurred, positioned in the upper half. Warm daylight, neutral cream architecture, subtle lavender reflections, realistic textures and fine film grain. Business-neutral setting without any medical, dental, retail or industry-specific equipment. Lower 50% is naturally very dark charcoal foreground with uncluttered negative space for white interface titles. Premium calm atmosphere, photographic not 3D. No text, logos, UI or watermark.

## Login movil

Diseno con fondo blanco y acento violeta inspirado en la referencia: campos y boton tipo pildora, acento lavanda de Odrix, iconos, mostrar/ocultar clave, recordar sesion, recuperacion y registro existentes. Volver conduce a la presentacion o al inicio de sesion segun el estado. Sin cambios en el login web. El acceso Google movil aun no esta conectado en AuthProvider; este rediseno conserva acceso por correo.

Vista previa aislada revisada en 390 x 844 y 320 x 568, incluyendo desplazamiento, validacion vacia, mostrar clave y registro, sin enviar formularios validos. TypeScript, ESLint y exportacion Android correctos. Falta comprobar teclado y flujos reales en dispositivo fisico.

CTA Continuar con Google incorporado con el icono multicolor y el estado Proximamente en la app. Usa signInGoogle del proveedor actual; en nativo informa google_native_pending. No se ha implementado OAuth nativo con este ajuste visual.
