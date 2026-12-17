# Informe de usabilidad y fases

## Lo que se ha abordado

- El zoom superior al 100 % amplía el visor y mantiene el fotograma completo dentro del espacio disponible. «Ampliar visor» lo abre también sin cambiar el zoom; «Ajustar», «Cerrar visor ampliado» o Escape lo devuelven al editor. El tamaño máximo depende del espacio de pantalla y de la relación del proyecto: no se puede llenar un rectángulo de otra proporción sin recortar o deformar. El zoom nunca cambia la exportación.
- Las copias completas están en su propia sección, dentro del área desplazable de la biblioteca, en lugar de ocupar una franja fija encima del pie.
- Se puede arrastrar el texto en el visor y ajustar allí su tamaño y el ancho del recuadro. El ancho sin burbuja se guarda en el proyecto y se usa también al exportar; versiones anteriores pueden ignorarlo. Si la línea no cabe, se recorta: añade saltos o amplía el recuadro. Con burbuja se ajusta su ancho existente. Las pistas bloqueadas no permiten modificarlo.
- Ya era posible importar PNG/JPG y otros formatos de imagen y cambiar posición/escala en el inspector. Se añadió selección y arrastre de imagen en el visor y un control rápido de escala. Un PNG transparente conserva su transparencia en la composición. **Eliminar automáticamente el fondo no está implementado.**
- Es posible elegir horizontal 16:9, vertical 9:16, cuadrado 1:1 o cine 2.40:1 también en un proyecto abierto. Cambiar el lienzo no reescala ni recoloca clips; revisa el encuadre. Se puede deshacer. Los formatos del proyecto nuevo ya incluían horizontal, vertical y cuadrado.
- La barra flotante se puede alternar entre horizontal y vertical, mover y restablecer. Ya existían los botones «Ir al inicio» e «Ir al final»; navegan al principio y final de la secuencia, no eliminan el contenido.
- Se han añadido pruebas automatizadas con tamaños de pantalla de teléfono y controles de ratón/teclado. Son emulaciones: **no certifican compatibilidad con todos los iPhone, Android o tabletas**. Los códecs, memoria, rendimiento, almacenamiento y reproducción en segundo plano dependen del dispositivo.

## Fases del plan existente

La fuente de la hoja de ruta es [FASES.md](FASES.md). Contiene **cuatro fases en total**. La fase 1 está cerrada con alcance limitado; **tres no están cerradas**: las fases 2 y 3 están en curso de forma parcialmente paralela y la fase 4 es futura. Por tanto, después de las dos fases en curso hay **una fase numerada futura**, no tres fases futuras nuevas. No hay fechas ni porcentajes objetivos comprometidos.

1. **Fase 2 — fiabilidad, compatibilidad y recuperación (en curso):** ampliar pruebas en teléfonos y tabletas reales, accesibilidad, códecs, proyectos largos, sincronización y recuperación ante cierres/cuota. La función básica y la copia local existen, pero no garantizan seguridad absoluta de datos.
2. **Fase 3 — capacidades avanzadas (en curso):** herramientas de imagen y texto, mejor interacción táctil, ajustes de lienzo, rendimiento, proxies, formas de onda, procesamiento en segundo plano y más transiciones. Este incremento cubre una parte de interacción y lienzo, no toda la fase. Propuesta priorizada: selección y redimensionamiento con tiradores directos y pruebas táctiles reales; luego una herramienta de eliminación de fondo opcional, local y con previsualización/confirmación; después mejorar rendimiento con proyectos largos.
3. **Fase 4 — IA local e interoperabilidad (futura):** investigar modelos, permisos y licencias; comparar e intercambiar proyectos con Concat solo después de pruebas reales. Eliminar silencios de forma inteligente es una propuesta para esta etapa o un incremento de audio de fase 3: debe permitir umbral, duración mínima, margen antes/después, vista previa, selección de qué cortes aplicar y deshacer. No conviene eliminar automáticamente todas las pausas cortas ni prometer detección perfecta de voz.

## Recomendaciones adicionales

- Probar archivos reales largos, reproducción/exportación en segundo plano y almacenamiento limitado en dispositivos físicos; ofrecer una copia antes de cambios destructivos.
- Añadir edición con tiradores accesibles de tamaño y recorte en el visor, sin romper fotogramas clave ni pistas bloqueadas.
- Para eliminación de fondo, conservar siempre el original y aclarar que el resultado puede fallar con bordes finos, pelo o movimiento; no subir medios sin consentimiento.
- Evitar afirmar precisión profesional, compatibilidad universal o paridad con Concat hasta que se verifiquen. Las capturas del usuario muestran una barra «Download» superpuesta que parece ajena al editor; no forma parte de los controles de Rewind ni se modifica desde este proyecto.
