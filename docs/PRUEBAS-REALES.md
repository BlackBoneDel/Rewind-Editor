# Guía de pruebas reales para Rewind

Esta guía ayuda a recoger evidencia en dispositivos físicos. **No es una certificación ni significa que solo queden pruebas físicas**: siguen pendientes ingeniería e investigación sobre IA multimodal, entrenamiento, interoperabilidad con Concat, códecs, rendimiento y sincronización profesional. Véase [FASES.md](FASES.md).

## Antes de empezar

- Registra versión o enlace, fecha, dispositivo, sistema, navegador y versión. La versión publicada puede no incluir todos los cambios de esta guía: si falta una función, marca el caso «no disponible» y anota la versión. Compara equipos sin extrapolar resultados.
- Trabaja con copias de archivos propios o con permiso y conserva originales y una copia externa. El almacenamiento del navegador puede borrarse; los proyectos no se trasladan automáticamente entre perfiles o dispositivos.
- Antes de cada prueba anota su resultado esperado y si el proyecto, el audio o el archivo son sintéticos o reales. Marca cada caso como **pasa**, **falla**, **no disponible** o **no probado**; guarda el mensaje y los pasos. No subas proyectos, rostros ni voz privados a incidencias públicas.
- La navegación HTTPS necesita una descarga inicial de la aplicación. Para probar sin conexión hay que esperar a que indique que está preparada, desconectar el dispositivo y volver a abrir la misma dirección y perfil. La caché puede ser eliminada por el navegador.

## Edición, persistencia y recuperación

1. Crea un proyecto con una imagen, un vídeo y audio cortos propios. Divídelo, recorta, cambia escala y volumen, y prueba deshacer y rehacer. **Esperado:** los cambios afectan al clip correcto y deshacer restaura el estado anterior.
2. Espera «Guardado localmente», vuelve a proyectos, cierra y abre el navegador y reabre el proyecto. **Esperado:** clips y medios vuelven a mostrarse. Anota si se solicita vincular algún archivo.
3. Descarga una copia completa `.rewindpack` y guárdala fuera del navegador. Crea o abre un proyecto de prueba desechable y restaura allí la copia: **restaurar reemplaza el proyecto abierto**. **Esperado:** se conservan estructura y medios de la copia. Límite documentado: 256 MiB; no uses la única copia de un proyecto importante.
4. Si el navegador admite Web Locks, abre el mismo origen en dos pestañas. **Esperado:** la segunda no edita mientras la primera mantiene el bloqueo. Sin Web Locks se avisa; no utilices ambas pestañas para editar.

## Exportación y sincronización

1. Usa una grabación propia con una palmada o destello identificable, conserva el original y exporta WebM. Reproduce ambos en el navegador y en un reproductor independiente disponible en el dispositivo.
2. **Esperado:** dimensiones, duración y contenido corresponden a la selección; imagen y sonido se mantienen aproximadamente sincronizados al principio y al final. Si puedes medirlos fotograma a fotograma, anota la diferencia y el método: esta prueba no certifica precisión profesional.
3. Prueba exportar un intervalo WAV y una captura PNG. **Esperado:** el WAV contiene el tramo de audio elegido y el PNG muestra el fotograma solicitado. Guarda mensajes de error y formato/códec si alguno no se admite.
4. Repite con al menos un vídeo de móvil y otro con movimiento, si tienes permiso. Anota duración, códec, resolución, tasa conocida, tiempo de exportación y cualquier sobrecalentamiento o bloqueo. No presupongas compatibilidad universal ni precisión de tasa variable.

## Voz y privacidad

1. En Asistente abre la sección de voz, pulsa «Grabar con micrófono» y concede permiso. **Esperado:** indicador visible; detener o cancelar apaga el indicador del navegador. Repite denegando el permiso y comprueba el mensaje.
2. Durante la grabación, cambia de pestaña o cierra el panel. **Esperado:** la grabación se cancela y el indicador del micrófono se apaga. Prueba también la parada automática a los 15 segundos. Si el navegador no admite la grabadora debe informarlo sin pedir permiso.
3. Para transcribir hay que aportar el modelo compatible descrito en [EXPERIMENTO-ASISTENTE.md](EXPERIMENTO-ASISTENTE.md). Graba una frase breve sin información sensible. **Esperado:** texto editable, posibilidad de cancelar y ninguna edición automática. Anota literalmente la frase y el resultado solo si tienes permiso; los errores son posibles.
4. Prueba «divide el clip» en una copia, seleccionando un clip y una posición interior. **Esperado:** se muestra una propuesta sin cambiar la línea de tiempo; solo se aplica tras confirmar y puede deshacerse. Una frase combinada como «divide el clip y añade un marcador» debe rechazarse.

## Cambios visuales aproximados

1. Elige un vídeo local de 1 a 60 s y hasta 20 MiB, con un cambio claro conocido; selecciona el clip y abre **Asistente → Buscar cambios visuales**. Si necesitas una muestra controlada, `tests/fixtures/scene-flash.webm` del repositorio contiene negro, blanco y negro.
2. **Esperado:** se proponen puntos orientativos y «Ir a» mueve solo el cabezal; no aparecen cortes ni marcadores nuevos automáticamente. Comprueba manualmente cada sugerencia. Selecciona puntos, prepara y confirma marcadores solo en una copia: deben aparecer únicamente tras confirmar y deshacerse juntos. Son marcadores de secuencia, no siguen a los clips. Los cambios entre muestras, el movimiento y los destellos pueden dar omisiones o falsos positivos; el porcentaje no es confianza.
3. Prueba un clip recortado, cancela durante el análisis y modifica el proyecto antes de que termine. **Esperado:** no se aplican ediciones y las sugerencias obsoletas no se muestran. Si el navegador no puede decodificar el vídeo en worker debe informar del error y conservar el proyecto.

## Registro recomendado

| Caso | Dispositivo / sistema / navegador | Medio y formato (sin datos privados) | Resultado | Evidencia o mensaje |
|---|---|---|---|---|
| | | | pasa / falla / no disponible / no probado | |

Para informar de un fallo, incluye pasos reproducibles, comportamiento esperado y observado, si ocurre sin conexión, y si persiste tras recargar. Comparte únicamente datos y medios cuya publicación esté autorizada.
