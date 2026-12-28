# Migracion a Expo SDK 58

Fecha: 2026-12-07.

## Versiones instaladas

- Expo 58.1.1 (SDK 58).
- React Native 0.88.1 y React/React DOM 19.3.0.
- Expo Router 58.0.34.
- Modulos Expo, animaciones, gestos, safe-area y tipos alineados con expo install --check.
- package-lock.json actualizado para instalaciones reproducibles.

## Compatibilidad

Referencias de TextInput y Pressable migradas a ComponentRef, tipos de refs de los tabs actualizados, tema sin esquema a light y AppState inicial nulo tratado como unknown. Sin cambios visuales ni modificaciones de datos o configuracion remota. app.json mantiene web.output static.

## Comprobaciones

- expo install --check: dependencias actualizadas.
- expo-doctor: 20/20 comprobaciones correctas.
- TypeScript y lint correctos.
- 25 pruebas locales de auth, password, email-change y theme-colors correctas. Sus servicios usan simulaciones y almacenamiento en memoria.
- Exportacion de produccion Android, iOS y web correcta.
- Login web compilado cargado en contexto aislado sin errores de consola; mostrar clave y formulario de registro comprobados sin enviar datos.
- Falta comprobar la app en un telefono fisico con Expo Go SDK 58.

La revision automatica rechazo inicialmente la suite completa por posible acceso a datos reales. Se verificaron y ejecutaron solo las cuatro suites locales indicadas.

npm audit informa 3 avisos moderados en la cadena expo > @expo/fingerprint > minimatch. No quedan avisos altos ni criticos. La correccion automatica propuesta rebaja Expo a SDK 52; no se aplico esa regresion.

## Abrir en Expo Go

Detener el Metro anterior con Ctrl+C y ejecutar desde la carpeta del proyecto:

```powershell
npx expo start --go --clear
```

Escanear el QR desde Expo Go SDK 58 con telefono y computadora en la misma red. No usar --android ni pulsar A para abrirlo en el telefono; esas opciones intentan abrir Android desde la computadora y requieren SDK local.

## Referencias oficiales

- https://docs.expo.dev/workflow/upgrading-expo-sdk-walkthrough/
- https://expo.dev/changelog/sdk-58
- https://docs.expo.dev/router/migrate/sdk-57-to-58/
