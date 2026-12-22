# Verificación de fase 2

Resultados de la revisión anterior en Linux x86-64, con la suite de entonces. Para los cambios y resultados posteriores, véase [AUDITORIA-MANUAL.md](AUDITORIA-MANUAL.md). La fase sigue abierta: estos resultados no certifican producción, sincronía profesional ni compatibilidad universal. Repetir una suite no crea pruebas independientes ni garantiza ausencia de defectos.

## Dos rondas de revisión

- Ronda 1: **80/80 ejecuciones** de las mismas 114 pruebas unitarias; 9.120 aprobaciones individuales.
- Ronda 2: otras **80/80 ejecuciones** de las mismas 114 pruebas; 9.120 aprobaciones individuales. En total: 160 ejecuciones de suite y 18.240 aprobaciones, no 18.240 casos diferentes.
- Las 114 pruebas unitarias y la compilación pasaron en Node 20.20.2, 22.22.3 y 24.24.0 en Linux. La compilación avisa de un módulo de exportación superior a 500 kB.
- Campaña [núcleo](INFORME-MUTACIONES-FASE2-CORE.json): 80/80 mutaciones detectadas, ninguna superviviente ni inválida. Campaña [recuperación](INFORME-MUTACIONES-FASE2-RECUPERACION.json): 80/80 detectadas, ninguna superviviente ni inválida. Comparten 60 mutaciones: 160 ejecuciones de mutantes, **100 operadores distintos**, no 160. Ambas ejecutan las 114 pruebas actuales.
- Campaña focalizada de [límites de copia](INFORME-FASE2-LIMITES.json): 10/10 detectadas; [relocalización](INFORME-MUTACIONES-RELOCALIZACION.json): 10/10 detectadas; ninguna inválida. Las campañas focalizadas pueden solaparse con las generales: no sumar sus resultados como si fueran todas distintas. Los seis supervivientes de la campaña anterior de recuperación quedaron detectados tras añadir casos de límites.
- Las mutaciones son una muestra seleccionada, no cubren toda la interfaz, almacenamiento o exportación; no prueban ausencia de fallos. Cada mutante corre sobre una copia aislada; errores de carga, timeout y suites incompletas no cuentan como detección.

## Navegadores y recuperación

- **23/23 pruebas Playwright** en Chromium 158.0.8127.0 y **23/23** en Chromium 133.0.6943.0, ambos sin interfaz gráfica en Linux, ejecución secuencial. Una ejecución anterior concurrente de Chromium 133 había fallado al crear una página; no se oculta ese timeout.
- Incluyen copia autocontenida, corrupción, restauración, fallos de cuota, proyecto guardado inválido, dos pestañas con Web Locks, ausencia simulada de OPFS, Web Locks o WebCodecs, cancelación de exportación, y relocalización con deshacer/rehacer y recarga. Importación y vinculación asíncronas rechazan sus resultados cuando cambia el proyecto mientras están pendientes; se probó la concurrencia en navegador.
- Ventanas de escritorio, tableta y móvil son viewports simulados, no dispositivos físicos. El entorno Linux/Chromium no demuestra compatibilidad Firefox, WebKit/Safari, Windows ni macOS. Un Firefox ESR 60 disponible no arrancó por falta de GTK y además es demasiado antiguo para servir como validación moderna. En aquella ronda la matriz CI estaba configurada pero aún no se había ejecutado; los resultados posteriores figuran al final de este documento.

## Exportaciones y límites de interpretación

- Proyecto sintético combinado a 720p y 30 fps: Chromium 133 exportó **60 segundos**, 40 clips de video VFR VP8/Opus, 60 clips de WAV y texto; el archivo contenía **1.800 paquetes de video**, 1280×720 y duración 60,013 s. Chromium 158 exportó **30 segundos**, 20 clips de video, 30 de audio y texto; 900 paquetes y duración 30,013 s. En ambos se midió brillo en tres posiciones y presencia de tonos de 440 y 660 Hz en tres fragmentos de audio.
- Son medios sintéticos repetidos, no una muestra representativa de archivos reales ni de códecs. Las mediciones no comprueban sincronía audio/video ni detección de pérdida de calidad profesional. Una pista de video normalmente tiene un paquete por fotograma aquí; no se afirma que esto sea una regla para todos los formatos.
- También se exportó una imagen estática a 720p: 60 s a 30 fps y 300 s a 1 fps en Chromium 158, y 30 s a 30 fps en Chromium 133; se revisaron duración y brillo central. Los conteos indicados entonces eran esperados por configuración, no un recuento independiente de paquetes.
- Se corrigió el caso VFR cuyo primer timestamp es positivo. El análisis sigue siendo limitado: faltan sincronización precisa, más medios y códecs, cargas largas variadas y otros dispositivos.
- El límite de copia de 256 MiB se comprueba con objetos simulados para los extremos; no se ha medido el uso real de memoria al procesar una copia completa de ese tamaño. SHA-256 detecta cambios accidentales pero no es firma ni cifrado. Guardar en el navegador no sustituye a conservar originales y copias externas.
- La restauración intenta limpiar archivos nuevos si falla; interrupciones de proceso, fallos de limpieza y cambios de almacenamiento pueden dejar huérfanos. No se ha demostrado recuperación transaccional integral ante cualquier cierre. El historial vive en memoria.

## Reproducir

```sh
npm run build
npm test
npm run test:repeat -- 80
npm run test:repeat -- 80
npm run test:mutation -- docs/INFORME-MUTACIONES-FASE2-CORE.json core
npm run test:mutation -- docs/INFORME-MUTACIONES-FASE2-RECUPERACION.json recovery
npm run test:mutation:backup -- docs/INFORME-FASE2-LIMITES.json
npm run test:mutation:relink -- docs/INFORME-MUTACIONES-RELOCALIZACION.json
npx playwright install chromium
npm run test:e2e -- --workers=1
# Con el servidor en el puerto 5174; ajustar duración según recursos disponibles:
REWIND_COMPLEX_SECONDS=60 npm run test:stress:complex
```

Para otras versiones de Chromium puede indicarse `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`; para otros motores, `REWIND_BROWSER=firefox` o `webkit` tras instalarlos. Los resultados dependerán del sistema, el navegador, los códecs y los recursos disponibles.


## Validación adicional de apariencia de texto

El tamaño de fuente opcional debe ser numérico, finito y positivo, y el color opcional debe ser textual; se siguen admitiendo campos ausentes y valores de color textuales históricos. No se valida que todos los colores textuales sean compatibles con cada motor. Esta restricción puede rechazar proyectos o copias antiguas que antes se abrían con tipos o tamaños inválidos. Los JSON rechazados no reemplazan el proyecto abierto; si el proyecto almacenado es inválido se protege y se ofrece descargarlo sin validar, sin medios. Conserva las copias originales.

Las pruebas unitarias cubren nulos, valores no numéricos y no finitos, tamaños no positivos y omisiones antiguas. Dos pruebas E2E en Chromium comprueban rechazo sin sobrescritura y protección del proyecto guardado. No cubren todos los campos opcionales ni todos los datos históricos.


## Medición sintética adicional de sincronización

En Linux x86-64, Chromium 133/SwiftShader exportó 30 s a 30 fps con diez copias consecutivas de `sync-flash.webm` (destello y tono de 1 kHz en cada copia). La salida duró 30,013 s y tuvo 900 paquetes de vídeo. Tras decodificar audio y vídeo independientemente con FFmpeg, los diez comienzos de tono y destello estuvieron dentro de 50 ms de sus instantes previstos y entre sí; en esta ejecución el tono se detectó 5 ms antes de cada segundo previsto y el primer fotograma luminoso 33,3 ms después: diferencia medida aproximada de 38 ms en cada repetición. Los umbrales fueron brillo medio >180/255 y RMS >0,15 en ventanas de 5 ms; la lectura del vídeo supone 30 fps constantes. Exportar y analizar tardó 156 s en este entorno. Una segunda ejecución con 30 copias durante 90 s produjo 90,013 s y 2.700 paquetes de vídeo; los 30 pares de eventos medidos cumplieron el mismo umbral y mostraron la misma diferencia aproximada de 38 ms. Exportar y analizar esa ejecución tardó 521 s.

**Límites:** es la misma fuente sintética corta repetida, no una grabación continua de 30 o 90 s ni una muestra de códecs/dispositivos reales; no demuestra ausencia de deriva continua, sincronización profesional ni generalidad. El margen incluye una cuantización de un fotograma y la detección depende de umbrales. El script admite duraciones múltiplos de tres de 3 a 120 s y requiere FFmpeg instalado por separado; no distribuye FFmpeg. La versión final del script comprueba también el número de fotogramas decodificados; esa comprobación se verificó con la ejecución de 3 s, no se aplicó retroactivamente a las ejecuciones largas. Ejemplo, con el servidor de desarrollo activo:

```sh
REWIND_SYNC_SECONDS=30 REWIND_FFMPEG=/ruta/a/ffmpeg npm run test:stress:sync
```

La versión posterior del script también admite `REWIND_SYNC_SOURCE` para medir **un solo archivo continuo** cuyos pulsos sigan el mismo patrón (1–1,2 s de cada bloque de 3 s). En una primera prueba de 6 s/320×180, la salida duró 6,013 s, tuvo 180 paquetes y 180 fotogramas decodificados y los dos pares de eventos midieron una diferencia de 38 ms. El proceso se ejecutó con prioridad reducida junto a una regresión y tardó 207 s; una primera prueba concurrente a 720p no acabó dentro de 300 s, por lo que no se considera aprobada ni se atribuye su causa con certeza. Los resultados cortos por sí solos no demuestran estabilidad ni deriva en una fuente larga.

Ejemplo de generación sintética y prueba de 6 s con FFmpeg (requiere `libvpx` y `libopus`):

```sh
ffmpeg -y -f lavfi -i "color=c=black:s=320x180:r=30:d=6,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(mod(t,3),1)*lt(mod(t,3),1.2)'" -f lavfi -i "aevalsrc='if(gte(mod(t,3),1)*lt(mod(t,3),1.2),0.6*sin(2*PI*1000*t),0)':s=48000:d=6" -c:v libvpx -deadline realtime -cpu-used 8 -g 30 -b:v 200k -c:a libopus -b:a 96k -shortest /tmp/rewind-sync-continuous-6.webm
REWIND_SYNC_SOURCE=/tmp/rewind-sync-continuous-6.webm REWIND_SYNC_SECONDS=6 REWIND_SYNC_SMALL=1 REWIND_SYNC_REPORT=1 npm run test:stress:sync
```

## Regresión y CI posteriores

La ejecución de CI [`50668557925`](https://github.com/BlackBoneDel/Rewind-Editor/actions/runs/50668557925), commit `0ed0c85`, terminó correctamente en Chromium, Firefox y WebKit sobre Linux, además de unitarias y compilación en Linux, Windows y macOS. Esos resultados no equivalen a pruebas en teléfonos físicos ni a una certificación general de sincronía o recuperación.

Una regresión Chromium local de 382 casos terminó con **369 aprobados, 8 omitidos y 5 fallidos**. Cuatro pruebas offline se ejecutaron erróneamente con `dist` compilado para `/Rewind-Editor/` aunque sus servidores esperaban `/`; la quinta alcanzó el tiempo de espera de reproducción de audio. Tras recompilar `dist` para `/`, se ejecutaron secuencialmente los tres archivos implicados: **10/10 pasaron**, incluidos los cinco casos fallidos. Esta repetición no convierte la ejecución original en una regresión completa aprobada ni demuestra por sí sola la causa de la espera de reproducción.

### Fuente continua de 90 s

Una fuente VP8/Opus sintética continua de 90 s generada con el mismo patrón se exportó como un único clip a 1280×720 y 30 fps. La salida duró 90,013 s, tuvo 2.700 paquetes y 2.700 fotogramas decodificados independientemente. En los 30 puntos medidos (de 1 a 88 s) el comienzo de cada destello se detectó 33,3 ms después del segundo previsto y el tono 5 ms antes: unos 38 ms de diferencia según este método, sin aumento observable entre esos puntos. La exportación y el análisis tardaron 459 s en Linux/Chromium 133 con SwiftShader. Es una sola muestra sintética, no una garantía para otros archivos, máquinas o códecs.

**La diferencia fija no es cero y requiere interpretación cuidadosa.** En una ejecución separada de 6 s, FFmpeg `showinfo` indicó para la fuente un primer PTS de vídeo de 0,014 s y el primer fotograma luminoso en 1,014 s; para la salida indicó 0,007 s y 1,040 s respectivamente. El detector por índices presupone 30 fps constantes y el audio PCM extraído no conserva por sí mismo los timestamps del contenedor; no se ha demostrado la causa exacta de la diferencia ni medido sincronía absoluta profesional. No extrapolar este resultado a todas las grabaciones. `REWIND_SYNC_OUTPUT` permite conservar expresamente una exportación temporal para investigaciones posteriores; por defecto el script no guarda archivos.

Una prueba separada con una fuente continua sintética H.264/AAC de 3 s, exportada a WebM en 320×180, obtuvo 90 paquetes y 90 fotogramas decodificados; el destello y el tono se detectaron ambos en 1,000 s con el mismo método. Solo contiene un evento, por lo que no permite evaluar deriva. La fuente se generó con el mismo comando anterior cambiando la duración a 3 s y la salida a `-c:v libx264 -pix_fmt yuv420p -preset veryfast -g 30 -c:a aac -b:a 96k -movflags +faststart -shortest archivo.mp4`. En la muestra de 6 s WebM, MediaBunny informó primer timestamp de vídeo `0,007 s` y audio `-0,007 s`; en la muestra MP4 de 3 s informó vídeo `0 s` y audio `-0,021333 s`. Estos datos y el resultado distinto hacen plausible que timestamps y cuantización influyan, pero **no demuestran la causa** del desfase medido.

#### Diagnóstico con timestamps de decodificación

Para no depender únicamente del índice de fotograma o muestra, `tests/research/inspect-sync-pts.mjs` analiza el PTS comunicado por FFmpeg para cada fotograma y cada bloque de audio, aplicando el mismo umbral visual y ventanas RMS de 5 ms dentro de cada bloque. Sobre la muestra WebM continua de 6 s, detectó en la **fuente** vídeo/audio en 1,014/1,0055 s y 4,014/4,0055 s (≈9 ms), y en la **salida** 1,040/1,0055 s y 4,040/4,0055 s (≈35 ms). La diferencia entre mediciones fuente/salida fue aproximadamente 26 ms en esos dos eventos. En la muestra MP4 H.264/AAC de 3 s, el diagnóstico dio ≈4 ms en la fuente y ≈2 ms en la salida, para un único evento. Los umbrales, la segmentación de bloques, los PTS ajustados por FFmpeg y la cuantización limitan la precisión; estos datos no identifican por sí solos la causa ni garantizan precisión profesional. La diferencia observada en WebM debe seguir investigándose, no esconderse con una tolerancia mayor.

Para repetir el diagnóstico con una salida guardada explícitamente por el script:

```sh
REWIND_FFMPEG=/ruta/a/ffmpeg node tests/research/inspect-sync-pts.mjs /ruta/a/salida.webm 1 4
```

En esa inspección concreta, el PTS luminoso de la fuente (`1,014 s`) cae entre los PTS de salida `1,007 s` y `1,040 s`; este último es el primer fotograma luminoso observado. Es coherente con una cuantización al siguiente fotograma de salida, pero hacen falta pruebas con otras tasas, offsets, contenedores y criterios de muestreo para atribuir el resultado a una causa concreta o decidir cambios del renderizador.

La siguiente regresión Chromium, esta vez con `dist` compilado para `/`, terminó con **373 aprobados, 8 omitidos y 1 fallo**. El fallo estaba en una prueba que esperaba primero el avance del vídeo y después el del audio; al finalizar el clip de audio de un segundo, su elemento ya no estaba activo y la espera posterior vencía. La captura mostró el cabezal al final del proyecto. La prueba se modificó para registrar los avances observados durante la reproducción, antes de que termine el clip, y después comprobar ambos; también permite que la reproducción haya llegado al final antes de intentar pausar. El archivo completo pasó **6/6** secuencialmente y el caso modificado **10/10** en dos workers en Chromium. Esas repeticiones no convierten retroactivamente la regresión completa en aprobada ni excluyen otros problemas de reproducción.

Se amplió la fuente sintética continua H.264/AAC a **90 s**, exportada a WebM 1280×720/30 fps como un único clip: duración 90,013 s, 2.700 paquetes y 2.700 fotogramas decodificados. Los 30 pares de eventos coincidieron al milisegundo en el método por índices; el diagnóstico con PTS midió diferencias de 0–4 ms en la fuente y 1–2 ms en la salida. El límite de las ventanas de audio es 5 ms y el vídeo se muestrea por fotogramas, por lo que **no significa sincronía exacta a 1 ms**. La ejecución y análisis tomaron 480 s en Linux/Chromium 133. Son dos fuentes sintéticas y dos códecs concretos, no una validación profesional ni una prueba en dispositivos físicos.

La CI posterior para `f5d617c` volvió a fallar en ese caso en Chromium y Firefox, esta vez al esperar el avance del vídeo registrado en el elemento inicial. Otra medición local capturó eventos en el documento y con el audio de un segundo falló 6 de 10 repeticiones aisladas en dos workers al esperar su avance; no demuestra por qué no se observó. Para el flujo de persistencia se cambió a la muestra existente de cuatro segundos y se registran eventos en captura para observar también elementos remontados: **10/10 repeticiones** pasaron en Chromium local. Esto no demuestra que la reproducción de clips cortos sea fiable bajo todas las cargas, ni equivale a una regresión completa o a aprobación en Firefox/WebKit. Otra regresión local se interrumpió tras un fallo en cancelación y concurrentemente con estas repeticiones; no se ha determinado su causa.

La CI `50677791807` para `fd35ac4` pasó Chromium, Firefox, unitarias y demás jobs; WebKit falló inicialmente al no encontrar en 30 s el clip OGG importado. Se repitió el job fallido y la ejecución quedó en **success**; la repetición no explica el primer fallo ni prueba fiabilidad universal del códec. Una regresión local posterior, con un worker, terminó en **373 aprobadas, 8 omitidas y 1 fallida**: la aserción de cancelación encontraba dos elementos `status` distintos (aviso de audio preparado y aviso del diálogo). Se acotaron las aserciones al diálogo de exportación y el archivo completo de cancelación pasó **5/5**. La regresión completa original sigue siendo fallida; no se la cuenta como aprobada por esta repetición focalizada.

La CI `50682123472` de `d9e4833` terminó fallida: WebKit agotó 45 s en las consultas de diagnóstico VP9 y VP8, aunque el caso que consulta primero Opus respondió; 288 pruebas WebKit aprobaron y 92 se omitieron. No se ha establecido la causa ni se considera que las consultas de códecs estén garantizadas en todos los navegadores. La regresión Chromium local siguiente se interrumpió tras un fallo de accesibilidad al inicio; el archivo completo de accesibilidad pasó 10/10 en una repetición secuencial posterior. Esto no convierte en aprobada la regresión interrumpida ni demuestra la causa de su fallo.

El diagnóstico WebKit de códecs ahora registra explícitamente si una promesa sigue sin responder tras 10 s, sin afirmar que el códec sea compatible ni iniciar otra consulta. Este límite solo funciona si el event loop del navegador sigue activo: un bloqueo síncrono todavía puede agotar la prueba. Las pruebas funcionales de exportación y cancelación siguen separadas del diagnóstico y no se han sustituido por esta observación.

La CI `50886091689` para `c7a4256` terminó **success**, incluida la matriz de navegadores: Chromium, Firefox y WebKit. La prueba multinavegador de onda de vídeo permitía degradación explícita o una omisión si no se anunciaba el códec; el resultado global por sí solo no demuestra que se generara la onda en los tres motores. Para las próximas ejecuciones, los resultados de onda de vídeo, vista ligera de imagen y diagnóstico de códecs se resumen en anotaciones de CI, distinguiendo disponibilidad de error u omisión.

La CI `50889013476` para `86a471d` terminó **success**: Chromium 386 aprobadas/8 omitidas, Firefox 271/123 y WebKit 293/101. Incluye las pruebas de vista ligera de imagen y onda de vídeo existentes en ese commit, pero las pruebas multinavegador de estas funciones admiten un diagnóstico de incompatibilidad: sin resultados de capacidad conservados en esa ejecución no se debe deducir que las generaron en los tres motores. Las anotaciones añadidas después permiten distinguirlo en nuevas ejecuciones.

La CI `50892902850` para `1ac08cd` terminó **success**: Chromium 393 aprobadas/8 omitidas, Firefox 272/129 y WebKit 294/107. Las anotaciones de las pruebas acotadas registraron creación efectiva de vista ligera de imagen y onda de vídeo de la muestra en los tres motores; esto no amplía por sí solo la compatibilidad a otros archivos o dispositivos. Las consultas aisladas de VP9 y VP8 de WebKit terminaron con el contexto cerrado; la consulta Opus seguida de VP9 devolvió `true`. Por tanto la matriz exitosa no certifica esas consultas aisladas ni el diagnóstico frente a bloqueos síncronos. Las pruebas E2E de formas nuevas se ejecutaron en Chromium y se omitieron en Firefox/WebKit.

Regresión local adicional de Chromium 133 sobre los incrementos hasta `1ac08cd`: **390 aprobadas, 8 omitidas y 3 fallidas** en 48,2 minutos, con dos workers. Las tres fallaron esperando 90 segundos la descarga WebM (interpolación de volumen y dos casos de audio fuera de los límites de preparación); la causa no se ha demostrado. La repetición focalizada posterior con un worker pasó 3/3 (56,3 s, 52,3 s y 51,7 s). Esto no convierte la regresión inicial en aprobada ni prueba rendimiento bajo carga; la CI anterior, en otra máquina, sí completó su matriz Chromium.

## Restauración concurrente y medios recién escritos

Se detectó y corrigió una carrera de restauración: mientras se escribía un segundo medio, otra edición podía abrir un JSON que vinculase el primer ID recién escrito; al cancelar la restauración por el cambio del proyecto, la limpieza anterior borraba ese medio. La limpieza ahora conserva los IDs presentes en el proyecto o en deshacer/rehacer, y se revisa una revisión monotónica de edición además de la identidad del objeto, para rechazar también la secuencia editar y deshacer que vuelve al mismo objeto. La operación comprueba que sigue activa y que el commit tuvo éxito. Los medios no referenciados se intentan limpiar, sin prometer una transacción global entre OPFS e IndexedDB.

Dos E2E Chromium simularon una escritura OPFS detenida y vinculación concurrente: con la edición activa y con ella deshecha, el medio vinculado sobrevivió a la recarga y el segundo medio no referenciado se limpió. Como controles, el caso activo falló con el código anterior y el caso deshecho falló al eliminar la comprobación de revisión. Una ronda focalizada previa a la aserción adicional de limpieza pasó 37/37 pruebas de recuperación, caché y persistencia; las dos pruebas ampliadas también pasaron por separado. No prueban todas las carreras, otros motores ni cierres inesperados.

La revisión monotónica también protege la importación de medios, la vinculación, la apertura de JSON y la generación de formas frente a una edición seguida de deshacer durante la operación asíncrona. Se comprueba el resultado de los commits de apertura y vinculación, y las limpiezas de medios recién escritos consultan también deshacer/rehacer. Con Chromium se verificaron los casos de cambio y de cambio/deshacer; una ronda focalizada de recuperación, caché, formas y persistencia pasó **46/46**, y pasaron 1220 unitarias y build. Las otras operaciones asíncronas y la limpieza entre sistemas de almacenamiento todavía no están completamente cubiertas.

Se extendió el control de revisión al cargar el vídeo de ejemplo y durante la aplicación de una imagen procesada. Con Chromium, 12/12 pruebas focalizadas de fondo y vídeo de ejemplo pasaron, incluidos casos de cambio y cambio/deshacer; también pasaron 15/15 en la ronda anterior que incluía segmentación de persona. Estas pruebas no demuestran que todas las operaciones asíncronas estén cubiertas.

El arrastre de clips en línea de tiempo también descarta el borrador si hubo una edición intermedia, aunque después se deshiciera. Pasaron 7/7 pruebas Chromium de seguridad de línea de tiempo; el control negativo sin la revisión monotónica falló en el caso editar/deshacer. No cubre todos los gestos del visor.

La CI `50919061947` (`b507460`) falló en WebKit: la consulta de VP9 agotó los 45 s de la prueba. Chromium terminó con 412 aprobadas y 8 omitidas; los demás jobs finalizaron correctamente. No se ha demostrado la causa del bloqueo. El diagnóstico de códecs se ejecuta ahora en un proceso independiente con un límite externo: si no responde se informa como tal, sin declarar soporte. El límite incluye inicio y cierre del navegador; no demuestra que la consulta en la aplicación sea recuperable ante un bloqueo síncrono. El vigilante y los casos de error se probaron en Chromium; la ejecución real en WebKit queda pendiente de la nueva CI.

Los tiradores de escala, giro y ancho y los arrastres de imagen/texto capturan la revisión al iniciar el gesto y rechazan la confirmación si hubo una edición intermedia, incluso si se deshizo en el mismo lote de eventos. En Chromium, los cuatro primeros controles fallaban antes de la corrección; después pasaron cinco casos (incluido el texto), sin introducir un paso de historial, y 32/32 pruebas de tiradores y gestos de imagen, texto y vídeo. No equivale a validar otros navegadores o todos los gestos.

La importación SRT ahora captura la revisión del proyecto antes de leer el archivo y descarta el resultado si hubo una edición o pérdida de escritura. En Chromium pasaron 5/5 pruebas de subtítulos, incluidos editar/deshacer y dos lecturas terminadas en orden inverso; los dos casos de edición fallaban antes del cambio. La regresión integral del commit anterior se ejecuta en una copia aislada para no alterar sus fuentes mientras se continúa trabajando.

Si el selector de destino o la apertura del archivo no responden, cancelar ya no deja la interfaz esperando indefinidamente. Una selección tardía se ignora; si la escritura se abre después de cancelar, se solicita su aborto sin iniciar la exportación. Se añadió un límite de 5 min al selector y de 30 s a la apertura; la API nativa no permite cerrar desde la aplicación un diálogo del sistema ni garantizar que la limpieza de una implementación bloqueada termine. Las dos simulaciones E2E fallaban antes y pasaron después; 6 pruebas unitarias y 15/15 E2E focalizadas de cancelación y escritura WAV pasaron en Chromium. No cubren todos los bloqueos durante la escritura o el cierre posteriores.

Las escrituras y cierres directos de PNG, WAV y WebM tienen ahora plazo de 30 s y atienden la cancelación; el intento de abortar el archivo y la cancelación del muxer se esperan como máximo 2 s. En Chromium se simularon escrituras bloqueadas en los tres formatos y cierres bloqueados en PNG y WebM; también se verificaron archivos PNG y WebM directos terminados y un WAV directo. Una ronda de cancelación y exportación pasó **20 pruebas, con una omitida**; otras 21 unitarias focalizadas y compilación pasaron. Si una operación real no responde, los límites liberan la interfaz pero no pueden interrumpir forzosamente la API nativa; en particular, un cierre ya iniciado podría finalizar después. La interfaz advierte que se compruebe el archivo de destino. No se han simulado todos los posibles bloqueos del codificador o del sistema de archivos.

La preparación de medios para WebM ahora acota a 15 s la lectura de pistas, su comprobación de decodificación y el timestamp inicial; la decodificación de imágenes también admite cancelación y cierra un bitmap que llegue tarde. Dos bloqueos simulados (imagen y lectura de vídeo) dejaban la cancelación pendiente antes del cambio; tras corregirlo, ambas pruebas y los controles de salida directa y sincronía sin recorte pasaron en Chromium (4/4). Las APIs nativas que se queden bloqueadas síncronamente o no liberen recursos tras `dispose` siguen fuera de esta garantía.

Las CI `51163402157` (`8761ee3`) y `51164198849` (`3d666fa`) registraron fallos en el nuevo diagnóstico aislado: WebKit cerró el contexto y el proceso terminó con código 1 antes de informar el resultado. Se ajustó para registrar como «consulta falló» el error de la consulta (sin convertirlo en soporte), mientras que los errores de inicio del proceso siguen fallando y ahora muestran su diagnóstico sin URL. La comprobación simulada pasó en Chromium; queda pendiente una nueva ejecución real de WebKit. También se canceló el job macOS de ambas CI. La primera registró un fallo Chromium en `positive-offset.spec.ts` (brillo nativo 0 frente a >180 esperado); tres repeticiones locales pasaron, pero no explican el fallo ni convierten esa CI en aprobada.

La revisión de silencios captura también la revisión monotónica: si hay una edición seguida de deshacer mientras se lee el audio o antes de pulsar aplicar, se descarta la propuesta. Ambos controles negativos fallaron sin sus respectivas comprobaciones; la suite focalizada de silencios pasó 9/9 en Chromium, con exportación WAV y revisión de accesibilidad incluidos. No implica cobertura de todos los paneles asíncronos.

Las vistas previas de eliminación de fondo uniforme y segmentación experimental guardan la revisión desde que se inicia el procesamiento, no solo desde que se pulsa aplicar. La aplicación y el resultado tardío se rechazan después de editar y deshacer en un lote. Antes se reprodujo la aplicación de ambas vistas obsoletas; con la corrección pasaron 15/15 E2E Chromium de los dos paneles, incluidos cuatro casos de carrera (los workers demorados se simularon). No demuestra inferencia de IA en otros motores.

La CI `51167053404` (`084d36f`) falló en Firefox al probar el proxy con una muestra MP4: no llegó a aparecer el botón de añadir el archivo. La prueba anterior esperaba indefinidamente ese botón y no distinguía rechazo de importación de fallo de proxy. Se cambió para informar explícitamente si el navegador rechaza la fuente, sin contabilizarlo como conversión lograda; con Chromium registró creación y decodificación del audio. Esta corrección aún necesita confirmación de la siguiente CI en Firefox. La misma CI registró errores del diagnóstico WebKit ya descritos, un fallo al importar OGG en WebKit y la cancelación del job macOS; no se atribuye su causa ni se considera aprobada.

Se reprodujo un inicio duplicado de exportación cuando dos activaciones ocurrían antes de que React actualizara el botón: se abrían dos selectores y el control de cancelación solo retenía el último. Una guarda síncrona impide iniciar otra exportación mientras existe una activa. La regresión simuló dos activaciones, cancelación, reinicio y resolución tardía del primer selector; la suite de cancelación pasó 17/17 en Chromium y `tsc -b` pasó. Los bloqueos nativos síncronos y el cierre de archivo ya iniciado conservan las limitaciones indicadas arriba.
