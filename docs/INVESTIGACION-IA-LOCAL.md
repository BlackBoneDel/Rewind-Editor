# Investigación inicial: segmentación local de imágenes

Esta investigación **no implementa ni valida IA**. La herramienta actual elimina colores conectados; no reconoce personas ni objetos. Antes de incorporar un modelo hay que verificar procedencia, licencia de pesos, compatibilidad con el proyecto, calidad y coste real, además de pedir consentimiento para descargarlo si no se distribuye con la aplicación.

## Candidatos revisados

- [`@imgly/background-removal`](https://github.com/imgly/background-removal-js): la biblioteca declara AGPL-3.0 y su documentación indica que por defecto descarga archivos WASM y modelos desde servidores externos (modelo pequeño aproximadamente 40 MB). Incorporarla exige revisar obligaciones de licencia y privacidad, y cómo se distribuirían y actualizarían sus recursos; no se ha integrado.
- [`human_segmentation_pphumanseg` de OpenCV Zoo](https://github.com/opencv/opencv_zoo/tree/main/models/human_segmentation_pphumanseg): el directorio declara Apache-2.0 y un modelo ONNX para personas, no para cualquier objeto. La referencia Git LFS del modelo principal indica 6.163.938 bytes; su tamaño no incluye el motor de inferencia ni demuestra que sea adecuado para este editor. En este entorno no se pudo descargar el binario para verificar su contenido o ejecutar inferencia.

## Requisitos para pasar a implementación

1. Obtener pesos de una fuente verificable, documentar versión, licencia y atribución y comprobar integridad; evaluar por separado la licencia del motor y sus binarios.
2. Medir descarga, memoria y tiempos; definir límites de tamaño y cancelación en un worker. Ningún archivo del usuario debe enviarse a terceros sin consentimiento explícito.
3. Probar preprocesamiento, máscara, transparencia y exportación con imágenes representativas, errores, navegador sin soporte y modo offline tras preparar recursos. Advertir límites y no prometer una calidad universal.
4. Preservar el original y permitir revisar, deshacer y descartar resultados. Verificar compatibilidad real de navegadores y no confundir segmentación de personas con eliminación general de fondos.

## Candidato adicional: MediaPipe Selfie Segmentation

El paquete npm [`@mediapipe/selfie_segmentation` 0.1.1675465747](https://www.npmjs.com/package/@mediapipe/selfie_segmentation/v/0.1.1675465747) declara licencia Apache-2.0 en sus metadatos y contiene dos archivos `.tflite` de unos 249 kB cada uno y dos motores WASM de unos 5,6 MB cada uno; el paquete completo ocupa unos 12,4 MB descomprimido. La [ficha oficial del modelo](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf) también declara Apache-2.0 para los modelos general y horizontal; una [respuesta del proyecto](https://github.com/google-ai-edge/mediapipe/issues/6404) indica que incluye los pesos preentrenados y recuerda conservar licencia y atribuciones. Antes de distribuir esta copia concreta todavía hay que verificar la correspondencia de sus archivos, los avisos y las dependencias del motor; esto no constituye asesoramiento legal. La integración experimental posterior se describe al final de este documento. Es una solución orientada a personas, no una herramienta general para cualquier objeto. La ficha excluye vigilancia e identificación de personas, advierte sobre personas lejanas o a escalas distintas y sobre pérdida de detalles finos; su fin previsto es entretenimiento, no decisiones críticas.

Como prueba de viabilidad, con Chromium 133 en Linux/SwiftShader se ejecutó una inferencia sobre un lienzo sintético de 256 × 256 y se recibió una máscara de esas dimensiones. Las solicitudes observadas fueron locales (script, grafo, un modelo, JS y WASM SIMD); se bloquearon todas las externas. La prueba usó WebGL y **no verifica calidad**, personas reales, alpha correcto, otros motores o dispositivos, memoria, tiempos ni funcionamiento offline del editor. Esta ejecución tampoco demuestra que la biblioteca sea apta para un worker o que la integración no solicite recursos externos con otra configuración. Es una versión antigua; habrá que revisar mantenimiento y alternativas antes de elegirla.

Para reproducir la prueba aislada con dependencias de desarrollo instaladas y Chromium de Playwright disponible:

```sh
npm pack @mediapipe/selfie_segmentation@0.1.1675465747 --pack-destination /tmp
mkdir -p /tmp/rewind-mediapipe
tar -xzf /tmp/mediapipe-selfie_segmentation-0.1.1675465747.tgz -C /tmp/rewind-mediapipe
REWIND_MEDIAPIPE_DIR=/tmp/rewind-mediapipe/package node tests/research/mediapipe-probe.mjs
```

Opcionalmente `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` selecciona otro Chromium. La herramienta inicia un servidor efímero solo en localhost, expone una lista cerrada de archivos del paquete y bloquea cualquier solicitud externa; no carga medios del usuario. En la copia examinada, SHA-256 de `selfie_segmentation.tflite`: `8d13b7fae74af625c641226813616a2117bd6bca19eb3b75574621fc08557f27`. Esta huella identifica el archivo examinado; por sí sola no acredita procedencia o licencia.

También se probó una fotografía de 512 × 512: `astronaut.png` del paquete `scikit-image` 0.25.2. La documentación incluida en ese paquete identifica a la astronauta Eileen Collins, cita una imagen de NASA y la describe como de dominio público sin restricciones conocidas; no se añade la fotografía al repositorio. En esta única imagen la máscara tenía alpha 255 en un punto del rostro (46 %, 22 %) y alpha 0 en un punto del fondo (65 %, 15 %). Son solo dos muestras, **no** una evaluación de contornos, calidad, sesgo ni robustez; se necesitan más imágenes y verificar derechos de uso y distribución antes de utilizar datos en pruebas compartidas. No se subió la imagen a terceros durante la inferencia.

Para repetir también ese caso, además de preparar el paquete anterior:

```sh
python3 -m pip download --no-deps --dest /tmp scikit-image==0.25.2
unzip -p /tmp/scikit_image-0.25.2-*.whl skimage/data/astronaut.png > /tmp/rewind-mediapipe/astronaut.png
REWIND_MEDIAPIPE_DIR=/tmp/rewind-mediapipe/package REWIND_MEDIAPIPE_IMAGE=/tmp/rewind-mediapipe/astronaut.png node tests/research/mediapipe-probe.mjs
```

El script solo sirve el PNG local indicado al navegador efímero; no lo modifica ni lo incorpora al proyecto. La huella SHA-256 de la imagen examinada fue `88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5`.

### Experimento de worker con Tasks Vision

El intento de ejecutar directamente la biblioteca antigua en un worker de Chromium 133 falló al intentar cargar el `.tflite` mediante `importScripts`; no se ha investigado ni corregido esa ruta. En cambio, un experimento separado con `@mediapipe/tasks-vision` **1.1.1**, CPU/WASM y `OffscreenCanvas` sí devolvió una máscara de 512 × 512 en un worker para la misma fotografía; los dos valores de confianza muestreados fueron aproximadamente 1 en el rostro y 0 en el fondo. Se sirvieron el runtime y el modelo desde localhost y no se observaron peticiones externas. Esto es una prueba puntual, no una integración, comparación completa con el modelo original ni garantía de compatibilidad con Firefox, Safari, dispositivos físicos o imágenes reales variadas. El WASM cargado en esa prueba ocupa aproximadamente 13,5 MB sin comprimir.

Tasks Vision rechazó el modelo antiguo sin metadatos de normalización. Para investigar, se creó una **copia modificada** con metadatos RGB, media 0 y desviación 255, de acuerdo con el rango `[0,1]` indicado en la ficha; no se cambiaron deliberadamente sus pesos. El script compara el grafo desempaquetado, los metadatos originales y los 116 buffers originales; eso **no** demuestra equivalencia funcional completa. La huella de esa copia experimental fue `3157389c0aa7c78852673ad791baa1cd4016a780561f5a5f04ff27579f724ed5`. Sigue siendo necesario comprobar procedencia y avisos de todos los archivos, evaluar la modificación y comparar máscaras más ampliamente antes de distribuir nada.

Para reproducir, además de preparar el paquete antiguo y la imagen de la sección anterior:

```sh
npm pack @mediapipe/tasks-vision@1.1.1 --pack-destination /tmp
mkdir -p /tmp/rewind-tasks-1-1
tar -xzf /tmp/mediapipe-tasks-vision-1.1.1.tgz -C /tmp/rewind-tasks-1-1
python3 -m pip install --target /tmp/rewind-tflite-support tflite-support==0.4.4
PYTHONPATH=/tmp/rewind-tflite-support python3 tests/research/annotate-selfie-model.py /tmp/rewind-mediapipe/package/selfie_segmentation.tflite /tmp/rewind-mediapipe/annotated.tflite
REWIND_TASKS_DIR=/tmp/rewind-tasks-1-1/package REWIND_TASKS_MODEL=/tmp/rewind-mediapipe/annotated.tflite REWIND_TASKS_IMAGE=/tmp/rewind-mediapipe/astronaut.png node tests/research/tasks-vision-probe.mjs
```

En este Linux faltaba `libusb-1.0.so.0`, requerido indirectamente por el módulo de metadatos; se usó temporalmente la biblioteca x86-64 incluida en el paquete `libusb==1.0.26`. Los pasos anteriores requieren que la biblioteca esté disponible para Python. Los scripts son experimentales, no descargan modelos por su cuenta y no forman parte del editor ni de su preparación offline.


## Integración experimental y privacidad

El editor incorpora una primera integración para imágenes PNG/JPG de hasta 4 MP y 20 MiB. Usa `@mediapipe/tasks-vision@1.3.0`, CPU/WASM en un worker, vista previa y creación de un PNG nuevo sin modificar el original; no es segmentación general de objetos ni de vídeo. La ficha limita su uso a entretenimiento y desaconseja identificación, vigilancia y decisiones críticas. La preparación offline añade aproximadamente 16 MB sin comprimir; el primer análisis puede tardar y depende de `ImageBitmap`, `OffscreenCanvas`, workers de módulo, WASM y WebGL dentro del worker para preprocesamiento, incluso con inferencia CPU.

El modelo distribuido procede del paquete npm señalado arriba. La copia añade metadatos de normalización, con huella `3157389c0aa7c78852673ad791baa1cd4016a780561f5a5f04ff27579f724ed5`; el anotador en `tests/research/annotate-selfie-model.py` comparó el grafo y los 116 buffers originales. `public/third-party/mediapipe/` contiene la licencia Apache 2.0, el NOTICE completo del runtime 1.3.0 y atribución/aviso de modificación del modelo. Los metadatos del paquete original y la ficha oficial identifican Apache-2.0; no sustituye asesoría legal ni garantiza la idoneidad de todos los usos.

**Telemetría:** durante pruebas E2E se observó que Tasks Vision 1.3.0 intenta enviar métricas al cerrar. El NOTICE lo documenta. Para esta integración se restringe `fetch` en el worker a solicitudes GET de los tres activos locales exactos sin seguir redirecciones, y se bloquean `XMLHttpRequest`, WebSocket y EventSource; el bloqueo no modifica el NOTICE. La versión se fija en el lockfile: toda actualización debe auditarse de nuevo, incluidos otros posibles canales de red. La prueba Chromium observa las peticiones de la página durante análisis, aplicación y recarga y falló antes de este bloqueo; con el bloqueo pasó sin peticiones externas observadas. No debe extrapolarse a cualquier versión ni considerarse una auditoría de seguridad completa.

En Chromium 133 se comprobó un retrato puntual, alfa de rostro/fondo, historial, persistencia y cancelación; la compilación real en subruta realizó su primera inferencia ya sin conexión. También se probaron máscara inválida y bloqueo de pista. No demuestra precisión general, compatibilidad de todos los equipos, ni los resultados en Firefox o WebKit, que quedan sujetos a CI.

En una instalación nueva, Vite descubría la dependencia del worker durante el primer análisis y recargaba la página, cancelando silenciosamente la vista previa. Se reproduce con `node scripts/test-vite-cold-person.mjs` usando una caché temporal vacía: antes de incluir la dependencia en `optimizeDeps`, el contador de cargas pasó de 2 a 3 y no apareció la vista previa; después pasó el análisis sin recarga en Chromium local. La prueba se incorpora a CI. Esto explica las primeras pruebas fallidas en los tres motores de CI, pero **no demuestra todavía** que Firefox y WebKit completen la inferencia tras la corrección.

Tras corregir la recarga, CI Firefox y WebKit mostraron que el runtime intenta crear WebGL también con `delegate: CPU`; en esos entornos headless no pudo crear contexto y la inferencia falló con un error interno. La integración comprueba ahora la disponibilidad de WebGL dentro del worker y muestra un error comprensible si falta. Esto no implica que Firefox o Safari reales carezcan de soporte: depende del navegador, controlador y dispositivo.

La ejecución focalizada de CI del commit `952470c` aprobó los cuatro casos tanto en Firefox como en WebKit. En los entornos sin WebGL la prueba exige aviso explícito, que el original siga intacto y que no aparezca una vista previa; estos resultados **no equivalen a una inferencia exitosa** en esos navegadores. Sigue pendiente probar la segmentación real cuando dispongan de WebGL en un worker y en dispositivos físicos.
