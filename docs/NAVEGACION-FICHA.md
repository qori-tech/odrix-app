# Orientación en la ficha del paciente

El menú de la ficha se organiza en tres grupos: **Paciente**, **Atención clínica** y **Documentos y pagos**. Los accesos usan nombres más explícitos: Datos generales, Antecedentes médicos, Odontograma, Tratamientos, Sesiones y evolución, Recordatorios, Archivos y fotos, Consentimientos y Presupuestos y pagos.

La sección activa lleva fondo violeta, marca lateral y flecha. En web se anuncia además mediante `aria-current="location"`. Sobre el contenido se mantiene una barra de ubicación con el grupo, la sección y una explicación corta de su función, independiente del desplazamiento del contenido.

En móvil el menú se sustituye por un selector que muestra el grupo y la sección actuales. Se despliega con sus grupos, permite desplazarse hasta todos los accesos y se cierra al elegir uno. La explicación permanece visible, sin repetir el título que ya muestra el selector.

Se conservaron los permisos y los bloqueos durante operaciones en curso. Los grupos sin accesos visibles no aparecen. No hay cambios de datos, SQL, pestañas internas ni claves de permisos; solo presentación y navegación de las mismas nueve secciones.

Validación: TypeScript y ESLint de los archivos modificados correctos. Navegador con Auth/RPC simulados: nueve secciones en escritorio, ubicación actual actualizada, escritorio claro y móvil oscuro de 390 × 844, apertura/desplazamiento/cierre del selector móvil y selección de Presupuestos y pagos. Con un rol que solo permite Pacientes aparece únicamente Datos generales, sin grupos clínicos o financieros vacíos. Sin errores de consola ni desbordamiento horizontal en los recorridos finales comprobados.
