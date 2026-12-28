# Dashboard movil

Diseno exclusivo de Android/iOS mediante src/app/(app)/dashboard.native.tsx. La version web mantiene dashboard.tsx. El HTML exportado para web referencia el bundle del dashboard anterior; los hashes de dashboard.tsx y dashboard-header.tsx se conservan.

## Patron visual

Cabecera compacta, tipografia del sistema, tarjetas en dos columnas, una metrica lavanda, superficies blancas y acento violeta #6D5DFB. Grafico semanal de horas programadas con selector Semana/Anterior, dias seleccionables y resumen de citas completadas. Listas compactas de pendientes y actividad; navegacion inferior existente.

Las cabeceras nativas de Agenda, Pacientes, Tratamientos, Equipo, Cuenta y Configuracion reutilizan MobilePageHeader mediante dashboard-header.native.tsx. Sus formularios y contenidos conservan sus funciones actuales; el rediseno completo de cada modulo puede continuar por separado.

## Datos y acciones

Usa exclusivamente el resumen existente de Supabase y sus permisos. No agrega migraciones ni simula datos en produccion. Valores nulos muestran raya y estados de acceso; los ceros se conservan como ceros. El selector ofrece solo los dos periodos disponibles en el servicio. No muestra ingresos ni indicadores financieros inventados.

Deslizar para actualizar, compartir resumen con Share nativo, entrar a Cuenta, abrir Agenda/Pacientes desde indicadores y acceder a destinos de pendientes/actividad. Cabeceras del resto de modulos conservan su accion principal, cuenta y avisos existentes.

## Verificacion

- TypeScript y ESLint correctos.
- Ocho pruebas locales existentes de dashboard-model correctas, sin red ni datos reales.
- Exportacion de produccion Android, iOS y web correcta.
- Vista previa aislada con datos ficticios, 390 x 844 y 320 x 568: dos columnas, scroll, menu fijo, cambio de semana y dia; sin errores de consola ni desbordamiento horizontal.
- Falta prueba con sesion autenticada en Expo Go, refresco real y menu de compartir del telefono. La vista previa no sustituye el dispositivo.

Paleta corregida por indicacion del usuario: no se adoptan tarjetas negras de la referencia. Graficos, indicadores y selecciones mantienen los violetas y lavandas de la web.

## Bienvenida y resumen superior

Cabecera con foto propia o iniciales, nombre de la cuenta y campana con contador de avisos reales. La campana abre ClinicInboxPanel y actualiza su bandeja. Tu resumen usa tarjetas lavanda compactas en dos columnas con accesos a los modulos. Compartir conserva la exportacion nativa.

Selector Hoy/Esta semana funcional: Hoy muestra citas del dia, pacientes totales, pendientes y canceladas; Esta semana muestra citas sin cancelar, completadas, nuevos pacientes y horas programadas del periodo actual. Solo se usan los datos del servicio existente.

Revisado en 390 x 844 y 320 x 568 con datos ficticios: cambio del selector y callbacks de cuenta/avisos correctos, sin errores de consola. Ocho pruebas locales y exportacion Android/iOS/web correctas. La bandeja real y compartir en el telefono requieren comprobacion en Expo Go.
