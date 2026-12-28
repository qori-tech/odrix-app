# Ajuste de contraste del modo oscuro

Se corrigió la clasificación de colores compartida: los fondos pastel de estados se trataban como grises antes de reconocer su tono, por lo que ámbar, violeta, verde y rojo perdían su identidad en oscuro. Algunos fondos de columnas también coincidían con el lienzo.

`src/lib/theme-palette.ts` concentra la conversión oscura y separa página, paneles, tarjetas y controles. `appColor` mantiene los colores claros originales y aplica esa paleta solo en web mediante las mismas variables CSS y `light-dark()` que ya utilizaba la cuenta. Los textos secundarios, bordes y etiquetas de estado tienen más presencia. El color de los botones principales se conserva.

En Pacientes, las columnas tienen borde y altura mínima, y se estiran hasta la altura de la columna más larga sin introducir scroll vertical interno. Los estados vacíos tienen contorno discontinuo. El aviso de paciente creado recupera fondo verde y añade un borde de estado visible.

Validación:

- `npm run test:theme`: cinco pruebas aprobadas. Comprueban distinción de superficies, contraste mínimo de 4,5:1 para las parejas de texto/fondo principales evaluadas, estados y etiquetas blancas sobre el botón principal. No equivale a una auditoría de accesibilidad completa de todas las pantallas.
- TypeScript y lint del proyecto completo correctos.
- Navegador con Auth/RPC simulados: Kanban y ficha en oscuro, mismos componentes en claro, y vista móvil de 390 × 844 sin desbordamiento horizontal de la página. El Kanban conserva su desplazamiento horizontal propio.
- Creación de paciente simulada para verificar el aviso de confirmación real del componente: texto `rgb(138,192,158)`, fondo `rgb(28,63,38)` y borde `rgb(50,112,68)`; ya no se confunde con la página.
- Sin errores de consola en los recorridos finales comprobados. No se crearon pacientes ni se modificaron preferencias reales de Supabase.

No requiere SQL, cambios de autenticación ni migraciones.
