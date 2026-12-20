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

El paquete npm [`@mediapipe/selfie_segmentation` 0.1.1675465747](https://www.npmjs.com/package/@mediapipe/selfie_segmentation/v/0.1.1675465747) declara licencia Apache-2.0 en sus metadatos y contiene dos archivos `.tflite` de unos 249 kB cada uno y dos motores WASM de unos 5,6 MB cada uno; el paquete completo ocupa unos 12,4 MB descomprimido. La [ficha oficial del modelo](https://storage.googleapis.com/mediapipe-assets/Model%20Card%20MediaPipe%20Selfie%20Segmentation.pdf) también declara Apache-2.0 para los modelos general y horizontal; una [respuesta del proyecto](https://github.com/google-ai-edge/mediapipe/issues/6404) indica que incluye los pesos preentrenados y recuerda conservar licencia y atribuciones. Antes de distribuir esta copia concreta todavía hay que verificar la correspondencia de sus archivos, los avisos y las dependencias del motor; esto no constituye asesoramiento legal. No se ha integrado al editor. Es una solución orientada a personas, no una herramienta general para cualquier objeto. La ficha excluye vigilancia e identificación de personas, advierte sobre personas lejanas o a escalas distintas y sobre pérdida de detalles finos; su fin previsto es entretenimiento, no decisiones críticas.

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
