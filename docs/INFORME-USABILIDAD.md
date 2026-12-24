# Informe de usabilidad y fases

## Lo que se ha abordado

- El zoom superior al 100 % amplía el visor y mantiene el fotograma completo dentro del espacio disponible. «Ampliar visor» lo abre también sin cambiar el zoom; «Ajustar», «Cerrar visor ampliado» o Escape lo devuelven al editor. El tamaño máximo depende del espacio de pantalla y de la relación del proyecto: no se puede llenar un rectángulo de otra proporción sin recortar o deformar. El zoom nunca cambia la exportación.
- Las copias completas están en su propia sección, dentro del área desplazable de la biblioteca, en lugar de ocupar una franja fija encima del pie.
- Se puede arrastrar el texto en el visor y ajustar allí su tamaño y el ancho del recuadro. El ancho sin burbuja se guarda en el proyecto y se usa también al exportar; versiones anteriores pueden ignorarlo. Los tiradores permiten escalar y ajustar el ancho centrado del recuadro; si la línea no cabe, se recorta: añade saltos o amplía el recuadro. Con burbuja se ajusta su ancho existente. Las pistas bloqueadas no permiten modificarlo.
- Ya era posible importar PNG/JPG y otros formatos de imagen y cambiar posición/escala en el inspector. Se añadió selección y arrastre de imagen en el visor, control rápido y tirador de escala. Un PNG transparente conserva su transparencia en la composición. Se añadió eliminación local de fondos uniformes conectados a un punto elegido, con tolerancia y vista previa. Crea un PNG nuevo conservando el original; esa herramienta no reconoce personas ni funciona de forma fiable con fondos complejos. Existe además una herramienta experimental separada para personas, descrita en [INVESTIGACION-IA-LOCAL.md](INVESTIGACION-IA-LOCAL.md).
- Es posible elegir horizontal 16:9, vertical 9:16, cuadrado 1:1 o cine 2.40:1 también en un proyecto abierto. Cambiar el lienzo no reescala ni recoloca clips; revisa el encuadre. Se puede deshacer. Los formatos del proyecto nuevo ya incluían horizontal, vertical y cuadrado.
- La barra flotante se puede alternar entre horizontal y vertical, mover y restablecer. Ya existían los botones «Ir al inicio» e «Ir al final»; navegan al principio y final de la secuencia, no eliminan el contenido.
- Eliminación revisable de silencios en clips de audio: umbral, duración mínima y margen configurables; lista de intervalos seleccionables, escucha previa y aplicación deshacible. Mantiene huecos para no desincronizar otras pistas y no modifica el archivo original. Analiza como máximo 10 minutos, 256 MiB y audio mono o estéreo de 8–96 kHz; la decodificación depende del navegador. Un umbral RMS no identifica voz y puede confundir sonido suave con silencio.
- Se han añadido pruebas automatizadas con tamaños de pantalla de teléfono y controles de ratón/teclado. Son emulaciones: **no certifican compatibilidad con todos los iPhone, Android o tabletas**. Los códecs, memoria, rendimiento, almacenamiento y reproducción en segundo plano dependen del dispositivo.

## Fases del plan existente

La fuente de la hoja de ruta es [FASES.md](FASES.md). Contiene **cuatro fases en total**. La fase 1 está cerrada con alcance limitado; **tres no están cerradas**: las fases 2 y 3 están en curso de forma parcialmente paralela y la fase 4 tiene un primer experimento sin cerrar. Hay **una fase numerada adicional**, no tres fases futuras nuevas. No hay fechas ni porcentajes objetivos comprometidos.

1. **Fase 2 — fiabilidad, compatibilidad y recuperación (en curso):** ampliar pruebas en teléfonos y tabletas reales, accesibilidad, códecs, proyectos largos, sincronización y recuperación ante cierres/cuota. La función básica y la copia local existen, pero no garantizan seguridad absoluta de datos.
2. **Fase 3 — capacidades avanzadas (en curso):** herramientas de imagen y texto, mejor interacción táctil, ajustes de lienzo, rendimiento, proxies, formas de onda, procesamiento en segundo plano y más transiciones. Este incremento cubre una parte de interacción y lienzo, no toda la fase. Propuesta priorizada: ampliar los tiradores y realizar pruebas táctiles reales; ampliar la eliminación de fondo más allá de colores uniformes; después mejorar rendimiento con proyectos largos.
3. **Fase 4 — IA local e interoperabilidad (experimental):** hay una primera segmentación local de personas para imágenes, acotada y no destructiva, con limitaciones de WebGL, privacidad y calidad descritas en [INVESTIGACION-IA-LOCAL.md](INVESTIGACION-IA-LOCAL.md). No incluye segmentación general de objetos ni vídeo, ni reconocimiento de voz. La compatibilidad e intercambio con Concat siguen pendientes de pruebas reales; la fase no está cerrada.

## Recomendaciones adicionales

- Probar archivos reales largos, reproducción/exportación en segundo plano y almacenamiento limitado en dispositivos físicos; ofrecer una copia antes de cambios destructivos.
- Ampliar los tiradores del visor con recorte directo y validar en dispositivos físicos; los tiradores de escala y ancho ya respetan pistas bloqueadas e historial.
- Para eliminación de fondo, conservar siempre el original y aclarar que el resultado puede fallar con bordes finos, pelo o movimiento; no subir medios sin consentimiento.
- Evitar afirmar precisión profesional, compatibilidad universal o paridad con Concat hasta que se verifiquen. Las capturas del usuario muestran una barra «Download» superpuesta que parece ajena al editor; no forma parte de los controles de Rewind ni se modifica desde este proyecto.

## Verificación del incremento de silencios

En Chromium automatizado se analizaron WAV, MP3 y OGG/Vorbis con una pausa de dos segundos, incluyendo recorte y offset; para WAV se comprobó la selección de cortes, escucha, deshacer/rehacer, persistencia y exportación WAV mediante medición de muestras. También se probó un canal estéreo audible, cancelación previa y rechazo de parámetros inválidos. Esta muestra no acredita todos los códecs, equipos, dispositivos físicos ni detección de voz. El análisis rechaza discontinuidades y audio incompleto en vez de interpretarlos como silencio.

La ejecución de regresión local en Chromium tuvo 304 pruebas aprobadas, 8 omitidas y 1 fallo por espera del tiempo de reproducción; esa prueba pasó al repetirla aisladamente. No equivale a una regresión completa sin fallos. El incremento pasó 1.102 pruebas unitarias, siete pruebas específicas de navegador, compilación y una prueba de subruta/offline; la revisión automática axe de ese panel no detectó infracciones graves o críticas en el escenario probado.

## Verificación de fondos uniformes

La herramienta se limita a PNG/JPG de hasta 4 megapíxeles y 20 MiB. Inspecciona las dimensiones antes de decodificar, ejecuta el procesamiento en un worker y permite seleccionar una zona y tolerancia. En Chromium se verificaron con imágenes sintéticas la transparencia, el sujeto, la selección por puntero, JPG, bloqueo, invalidación al cambiar el proyecto, fallo de almacenamiento, historial, persistencia y PNG exportado. Una prueba de publicación también la ejecutó sin conexión. No se ha verificado segmentación de fondos complejos, vídeo ni dispositivos físicos.

En la regresión Chromium posterior a este incremento se aprobaron **314 pruebas y se omitieron 8** específicas de otros escenarios; no hubo fallos. También pasaron **1.109 pruebas unitarias** y la compilación. Es una ejecución automatizada en Linux, no una certificación en dispositivos físicos ni en otros motores.

## Verificación de tiradores

El tirador diagonal escala imagen o texto desde el centro; el horizontal modifica el ancho centrado del texto o burbuja. Admiten ratón, teclado y gestos táctiles emulados. Se comprobaron historial, bloqueo, persistencia, invalidez por cambios concurrentes, texto rotado, claves de escala y píxeles de PNG exportado. La prueba táctil emulada no sustituye pruebas en teléfonos o tabletas reales. Los tiradores no son un sistema completo de recorte o transformaciones libre.

En una prueba de encuadre se investigó un fallo intermitente: Chromium emitía `seeked` antes de que `drawImage(video)` produjera el fotograma; el primer lienzo era transparente y el mismo fotograma apareció después. La prueba espera ahora un píxel opaco (la exportación tiene fondo opaco) con tiempo límite antes de comprobar colores; no acepta un color incorrecto como válido.

## Almacenamiento local

La biblioteca permite consultar el estado de persistencia y estimaciones de uso y cuota del origen, y solicitar persistencia solo mediante una acción del usuario. Las pruebas simularon concesión, rechazo, ausencia de API y respuesta tardía; no equivalen a una concesión real en todos los navegadores. La persistencia no es una copia ni impide el borrado por el usuario.

### Verificación de este incremento

- **1.123 pruebas unitarias**, compilación de producción y `git diff --check`: aprobados. El empaquetador todavía avisa que un bloque supera 500 kB.
- Suite Playwright completa en Chromium 133/Linux: **331 aprobadas y 8 omitidas**, entre ellas diagnósticos específicos de WebKit. La suite se ejecutó antes de añadir el quinto caso específico sin `StorageManager`; después, los **5 casos de almacenamiento** pasaron por separado, con concesión/rechazo y API simulados, limpieza ante respuesta tardía y una comprobación axe.
- La compilación de Pages bajo `/Rewind-Editor/` pasó la prueba offline de importación, análisis, eliminación de fondo, tirador, consulta de almacenamiento y exportación. No confirma acceso sin red en todas las instalaciones ni dispositivos.
- En una pasada anterior de la suite, dos pruebas fallaron porque sus selectores no contemplaban los nuevos tiradores: se precisó el botón de ajuste y se limitaron las comprobaciones de orden a capas multimedia/texto. Después pasó la suite completa indicada arriba.

Estos resultados no verifican los cambios nuevos en Firefox, WebKit, sistemas operativos distintos de Linux ni dispositivos físicos. No equivalen a cobertura completa ni garantizan la concesión de persistencia por un navegador real.

## Análisis de forma de onda por bloques

Se amplió el análisis manual a audios elegibles de hasta 120 s y 64 MiB, mono o estéreo de 8–96 kHz. El análisis guarda únicamente 512 picos en la caché temporal compartida, no sustituye la decodificación utilizada para exportar y rechaza discontinuidades. Durante el trabajo sigue habiendo memoria temporal del decodificador y del bloque; no se ha establecido un máximo universal del navegador. Los WAV pequeños intentan la preparación PCM anterior, y si esta falla pueden analizarse visualmente por separado; para preparar un archivo que solo tiene onda se libera antes esa onda. Se verificó un WAV de 96 kHz que no admite la preparación PCM limitada a 48 kHz.

En Chromium 133/Linux se comprobaron muestras sintéticas de WAV, MP3, FLAC, AAC ADTS, OGG/Vorbis, OGG/Opus, M4A, WEBA, WebM y MP4 solo audio. También se comprobó el recorrido de interfaz de un WAV de 12 s y un OGG, picos y silencio, recarga y liberación, WAV exportado idéntico antes y después y rechazo de una discontinuidad Vorbis. Son archivos concretos; no garantizan todos los códecs o navegadores. El análisis anterior específico de MP3 y su campaña de mutaciones histórica no prueban el nuevo analizador.

## Apertura bloqueada de IndexedDB

La apertura de la base tiene un límite de 15 s. Tras ese límite se informa al usuario, se intenta abortar una actualización pendiente y se cierra cualquier conexión tardía sin iniciar transacciones desde la solicitud rechazada. Las pruebas simulan una respuesta tardía y ejercitan una eliminación realmente bloqueada en IndexedDB de Chromium; no certifican todos los cierres inesperados ni acotan la duración de las transacciones posteriores o de OPFS.

En la verificación de WebKit se detectó que Vite devolvía algunas respuestas HTTP 304 sin las cabeceras de aislamiento, y una recarga de module worker podía rechazarse. Se añadieron esas cabeceras antes de los middlewares y una prueba de revalidación 304. Las cabeceras del sitio publicado dependen del servidor de alojamiento; la prueba de Pages también ejercita el worker offline en una compilación de subruta.

La revisión local posterior al analizador de ondas obtuvo **343 aprobadas, 8 omitidas y 2 fallos por tiempo** en la suite completa Chromium; ambos casos pasaron al repetirse individualmente. Tras la protección de apertura de IndexedDB, pasaron **1.138 unitarias**, compilación y **53 pruebas E2E focalizadas** (almacenamiento, recuperación, inicio, trabajador y encabezados). La prueba de Pages offline pasó incluyendo dos procesamientos sucesivos del worker. La prueba enfocada de fondo en WebKit de CI pasó **6/6** después de corregir las cabeceras. No equivale a una regresión multinavegador completa para los cambios posteriores.

Tras añadir la alternativa visual para WAV que no se pueden preparar, pasaron **57 pruebas E2E** seleccionadas de audio, formas de onda y accesibilidad, además de la compilación y prueba de Pages offline. En CI se detectó que una prueba de tiempo de metadatos acortaba también el nuevo temporizador de IndexedDB; se aisló la simulación para activarla solo después de abrir el proyecto. Esto corrige la prueba, no modifica los plazos reales.

## Verificación multinavegador y exportación sintética larga

La ejecución de CI [50510673656](https://github.com/BlackBoneDel/Rewind-Editor/actions/runs/50510673656), correspondiente al commit `75ce402`, terminó correctamente: Chromium **349 aprobadas / 8 omitidas**, Firefox **246 / 111** y WebKit **268 / 89**. Las omisiones incluyen pruebas condicionadas por códec y navegador; no representan funciones verificadas. Los trabajos adicionales de WebKit y las pruebas unitarias en Linux, Windows y macOS también terminaron correctamente.

En el entorno Linux de 2 CPU y Chromium 133 con SwiftShader, una exportación sintética de 90 s con 60 clips de vídeo VFR, 90 de audio y un texto produjo 2.700 fotogramas a 30 fps y 1280 × 720, duración medida 90,013 s; el vídeo y los dos tonos estaban presentes en tres puntos muestreados. Tardó **692 s**. Un primer intento no terminó dentro de los 600 s que permitía el script; el segundo avanzó de forma continua y terminó al ampliarse el límite de la prueba a 900 s. Para 30 s en el mismo entorno tardó 149 s. Son proyectos sintéticos con muestras concretas; no certifican sincronía profesional ni rendimiento en otros equipos. El script admite ahora `REWIND_COMPLEX_REPORT=1` y `REWIND_COMPLEX_TIMEOUT_MS` para registrar progreso y ajustar el plazo de la prueba, no el del editor.

## Tirador de rotación del visor

El tirador circular permite girar imágenes, vídeos y textos desde el centro, con ratón, tacto y teclado. Mayús limita el arrastre a múltiplos de 15° o aumenta el paso del teclado a 15°; las claves de rotación existentes se editan en el cabezal. La modificación se confirma al soltar, se puede deshacer y se cancela si cambia el proyecto, la selección, el tiempo o el bloqueo. El tirador de escala también admite clips de vídeo; ambos respetan claves y bloqueo.

En Chromium se probaron el gesto, teclado, ajuste con Mayús, cancelación, bloqueo, historial, recarga, una clave animada, el color de píxeles de PNG y axe; también se ejecutó un gesto táctil emulado, que no sustituye dispositivos reales. En vídeo se comprobó además el cambio visual, la ocultación, la cancelación, las claves y los píxeles de una captura PNG de un fotograma. La compilación en subruta y la comprobación offline pasan con el nuevo control. Total local: 1.142 pruebas unitarias.


### Cancelación de gestos al cambiar el cabezal

Al cambiar el tiempo durante un arrastre de posición de imagen o texto, escala, ancho o rotación se descarta la previsualización en lugar de confirmar un valor calculado para otra posición. Se reprodujo el fallo previo de escala y se añadieron pruebas E2E para escala, ancho, rotación y posición; la posición también descarta el gesto si se pierde la captura del puntero; esto no cubre todas las interrupciones del navegador ni dispositivos físicos.

## Formas de onda de audio en vídeo

Los videos elegibles pueden analizarse manualmente desde **Medios**. La primera pista de audio se decodifica por bloques y se muestran 512 picos en los clips de vídeo, respetando sus recortes. El límite sigue siendo 120 s y 64 MiB, mono/estéreo de 8–96 kHz; depende de los decodificadores, y se rechazan pistas discontinuas, con tiempo inicial fuera del rango admitido, incompletas o sin audio. La onda es temporal, se comparte entre clips del mismo archivo y con la caché limitada de audio, se puede cancelar o liberar y no altera el original, el proyecto ni la exportación. No representa volumen, efectos ni sonoridad y no garantiza precisión de muestra.

En Chromium 133, tres pruebas comprobaron picos de un video WebM sintético con tono, recorte, igualdad byte a byte de dos exportaciones WAV, cancelación, recarga y fallo explícito de un video sin audio. Otras diez pruebas de accesibilidad pasaron en esa ejecución. No se han probado todos los contenedores, vídeos reales ni dispositivos físicos; Firefox/WebKit quedan pendientes de verificación efectiva de la función.

La compilación de subruta también analizó y liberó por primera vez la onda de ese vídeo con la red desconectada. En total pasaron 20 pruebas Chromium enfocadas de formas de onda y 1.172 unitarias; la prueba adicional multinavegador exige onda o un error explícito, sin considerar el error como una decodificación exitosa.

## Vistas ligeras para imágenes

Primer incremento de proxy **solo para imágenes**, no para vídeo: desde Medios se puede crear y liberar una vista PNG temporal de hasta 1024 píxeles por lado para el visor. El worker comprueba dimensiones antes de decodificar, limita la entrada PNG/JPG a 20 MiB y 4 MP y cada salida a 8 MiB; hay hasta tres resultados en memoria, el más antiguo se libera al crear un cuarto. El trabajo se puede cancelar, se termina al empezar reproducción/exportación y se descartan resultados tardíos o de un original sustituido. La vista no cambia el proyecto, copias ni exportación; se usa el original y la caché se pierde al recargar. El resultado puede verse menos nítido, usa memoria adicional y no garantiza mejorar rendimiento. Exige `OffscreenCanvas` y `createImageBitmap` en worker; se muestra un error si faltan.

En Chromium 133, siete E2E verificaron original y exportación PNG idéntica, recarga y liberación, cancelación y respuesta tardía, límites, hasta tres entradas, transparencia y accesibilidad axe en el estado creado. También se probó la primera creación y liberación en la compilación real de subruta ya sin conexión. Doce unitarias cubrieron validación de mensajes, cancelación, errores y timeout del worker. Hay una prueba multinavegador que acepta y registra un error explícito si falta soporte: que pase con error no significa que el proxy funcione en ese navegador. No se ha probado rendimiento en dispositivos físicos.

### Formas básicas rasterizadas (incremento de fase 3)

El panel Medios permite crear rectángulo, círculo, triángulo o flecha en un PNG transparente local de 512 × 512 con color elegido; se incorpora como medio de imagen y, si hay pista de vídeo desbloqueada y espacio, como clip. Es posible mover, escalar, girar y deshacer como cualquier imagen. La geometría y el color quedan rasterizados: no son formas vectoriales ni se pueden editar después de crearlas. Si la pista está bloqueada queda en biblioteca. Se descarta la creación pendiente si cambió el proyecto; no se realiza ninguna llamada de red para crearla.

Verificación local: 9 unitarias; 4 E2E Chromium 133 comprobaron transparencia y color, accesibilidad axe, historial, persistencia, exportación PNG, pista bloqueada y descarte por cambio de proyecto. La compilación real en subruta creó un triángulo por primera vez ya sin conexión; pasaron 1211 unitarias y build. Aún faltan verificación en otros motores y dispositivos físicos; esto no cierra la fase 3.

### Vista ligera experimental para vídeos silenciosos

Se añadió una conversión local opcional para el visor: solo archivos sin pistas de audio detectadas, de hasta 20 MiB y 10 segundos, con primer timestamp cercano a cero, más de 640 píxeles, hasta 4096 por lado y 8.294.400 píxeles. Se rechazan vídeos detectados como HDR o posiblemente transparentes y conversiones de más de 600 fotogramas. Un worker genera VP8/WebM de hasta 640 píxeles; el resultado se comprueba en duración, inicio y dimensiones, y se limita a 8 MiB. Se mantienen hasta tres en memoria. La cancelación termina el worker, y reproducir o exportar interrumpe una creación pendiente. Si el navegador no puede reproducir el resultado, se descarta y se recupera el original. Las copias y exportaciones siguen usando el archivo original. La reducción usa compresión con pérdida y puede alterar nitidez y color; no equivale al original.

Verificación local: 9 pruebas unitarias del controlador y 7 E2E Chromium con vídeo sintético, que comprobaron el fotograma aproximado en un punto, PNG exportado idéntico con y sin proxy, persistencia del original, cancelación, prioridad de reproducción, audio rechazado, timestamp positivo rechazado, fallback y accesibilidad axe. La compilación real en subruta creó el primer vídeo ligero ya desconectada; una prueba separada con caché Vite vacía no observó recargas en el primer uso. Pasaron 1220 unitarias y build. No se ha verificado fidelidad general, VFR complejo, HDR, transparencia, otros formatos, rendimiento, Firefox/WebKit o dispositivos físicos; no se admiten vídeos con audio y esto no cierra la fase 3.

También se comparó una muestra VFR silenciosa sintética en cinco posiciones (0,2 a 2,7 s), comparando los píxeles reducidos del original y del proxy con tolerancia de compresión; pasó cinco repeticiones Chromium. No demuestra fidelidad para todos los VFR ni sincronía audiovisual: la función sigue rechazando pistas de audio.

La CI `50915127795` (`b1269a0`) terminó correctamente. La prueba de capacidad de vídeo ligero registró creación y ancho de 640 píxeles para la muestra sintética en Chromium, Firefox y WebKit sobre Linux; las demás pruebas de proxy (exportación, cancelación, errores y timestamp) solo se ejecutaron en Chromium. No es prueba de compatibilidad general ni de dispositivos físicos. Esa ejecución también probó el primer uso con caché Vite vacía.

#### Ampliación acotada: una pista de audio

La vista ligera experimental también admite archivos elegibles con **una** pista de audio mono o estéreo de 8–96 kHz. El inicio de audio debe estar entre −50 y +10 ms y su duración final a no más de 100 ms del vídeo. El worker comprueba que se utilizó esa pista, la codifica a Opus y comprueba presencia, canales y tiempos del resultado. Rechaza varias pistas o tiempos fuera de esos límites en vez de crear silenciosamente un proxy sin audio. Estas comprobaciones de metadatos **no detectan todos los huecos, errores de decodificación ni desfases internos**. El audio y el vídeo se comprimen con pérdida y solo se usan en el visor; la exportación y las copias usan el original. En ese incremento la función era experimental y estaba limitada a 10 s/20 MiB; el límite de duración posterior se indica a continuación. Requiere soporte de decodificación y codificación en el navegador.

En Chromium 133/Linux, una muestra sintética H.264/AAC mono de 3 s permitió medir que el destello y el tono del original y proxy quedan dentro de 60 ms entre sí y 50 ms entre versiones; en otra muestra, dos tonos diferentes conservaron sus canales estéreo y se observó audio al reproducir el elemento del visor. Dos exportaciones WAV, antes y después de crear la vista ligera mono, fueron idénticas byte a byte. Otros dos medios sintéticos, con múltiples pistas o audio retrasado, fueron rechazados sin sustituir el original. No certifica sincronización profesional ni comportamiento en medios arbitrarios, VFR con audio, otros códecs o dispositivos. Firefox y WebKit quedan pendientes de la CI de esta ampliación.

La compilación en subruta también completó en Chromium la primera conversión de esa muestra mono ya desconectada y decodificó su pista en el resultado. La prueba no establece funcionamiento offline universal de códecs.


### Ampliación del vídeo ligero a 20 segundos

El límite experimental de duración se amplió de 10 a **20 segundos**, manteniendo el tope de 20 MiB de entrada, 600 fotogramas, 8 MiB de salida, 120 s por conversión y el resto de restricciones anteriores. Por ejemplo, un vídeo de 20 s a más de 30 fps puede exceder el límite de fotogramas; no se garantiza conversión de todos los medios de 20 s. El visor y el worker consultan la misma constante.

En Chromium se verificó una muestra H.264/AAC de 12 s con destellos y tonos a los 3 y 9 s: se observaron las señales y períodos silenciosos en original y proxy, y la exportación WAV de un segmento tardío fue idéntica antes y después. Se verificó también el borde exacto de 20 s con un vídeo silencioso sintético de 6 fps y el rechazo de 20,5 s. La suite focalizada pasó 15/15 y el caso de borde adicional pasó por separado; 9 pruebas unitarias y `tsc -b` pasaron. Son muestras simples: no prueban sincronía cuadro a cuadro, continuidad interna de audio, todos los fotogramas, códecs, dispositivos ni otros motores. La duración máxima del proxy permanece muy por debajo de una solución general.

La conversión con audio comprueba además los metadatos de hasta 20.000 paquetes antes de convertir: rechaza duraciones superiores a 200 ms, tiempos no finitos y saltos o solapamientos entre paquetes mayores de 30 ms. Es una restricción conservadora y puede rechazar archivos válidos; no inspecciona todas las muestras ni demuestra continuidad tras la decodificación o recodificación. En Chromium una muestra AAC con un paquete de duración declarada de 533 ms se rechazó antes de convertir conservando el original; anteriormente esa muestra también acababa rechazada, pero después de convertir, por tiempos de salida incompatibles. Pasaron 17/17 E2E focalizadas y 8 unitarias de la nueva comprobación. Faltan más códecs, medios reales y motores.

### Vídeo ligero de hasta un minuto (experimental)

El límite de duración se amplió de 20 a **60 segundos**, sin modificar los demás límites: 20 MiB de entrada, 600 fotogramas, 8 MiB de salida y 120 s de trabajo, además de las restricciones de pistas, dimensiones y códecs. El límite de fotogramas significa que un minuto a más de 10 fps normalmente se rechazará, por lo que esto no es un proxy general de un minuto ni garantiza convertir todos los archivos elegibles por duración. La exportación sigue usando el original.

En Chromium Linux se comprobó una muestra sintética H.264/AAC mono de 60 s y 6 fps: destellos y tonos en 10 y 50 s, silencios intermedios, duración, liberación y exportación WAV tardía idéntica antes y después. La conversión tardó aproximadamente 27 s en esta ejecución. También se rechazaron 60,5 s y una muestra de 20,1 s y 603 fotogramas conservando el original. No se midió memoria máxima ni se probó esta ampliación con grabaciones reales, Firefox o WebKit; las muestras no garantizan sincronía exhaustiva o fidelidad general. Las 23 pruebas focalizadas de SRT y proxy pasaron en Chromium y el caso de fotogramas pasó por separado; pasaron 1237 unitarias y la compilación.
