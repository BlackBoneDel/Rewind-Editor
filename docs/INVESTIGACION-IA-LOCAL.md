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

El paquete npm [`@mediapipe/selfie_segmentation` 0.1.1675465747](https://www.npmjs.com/package/@mediapipe/selfie_segmentation/v/0.1.1675465747) declara licencia Apache-2.0 en sus metadatos y contiene dos archivos `.tflite` de unos 249 kB cada uno y dos motores WASM de unos 5,6 MB cada uno; el paquete completo ocupa unos 12,4 MB descomprimido. La declaración del paquete **no sustituye** verificar por separado la procedencia, licencia y condiciones de los pesos y de sus dependencias antes de distribuirlos. No se ha integrado al editor ni se considera aprobada su licencia. Es una solución orientada a personas, no una herramienta general para cualquier objeto.

Como prueba de viabilidad, con Chromium 133 en Linux/SwiftShader se ejecutó una inferencia sobre un lienzo sintético de 256 × 256 y se recibió una máscara de esas dimensiones. Las solicitudes observadas fueron locales (script, grafo, un modelo, JS y WASM SIMD); se bloquearon todas las externas. La prueba usó WebGL y **no verifica calidad**, personas reales, alpha correcto, otros motores o dispositivos, memoria, tiempos ni funcionamiento offline del editor. Esta ejecución tampoco demuestra que la biblioteca sea apta para un worker o que la integración no solicite recursos externos con otra configuración. Es una versión antigua; habrá que revisar mantenimiento y alternativas antes de elegirla.

Para reproducir la prueba aislada con dependencias de desarrollo instaladas y Chromium de Playwright disponible:

```sh
npm pack @mediapipe/selfie_segmentation@0.1.1675465747 --pack-destination /tmp
mkdir -p /tmp/rewind-mediapipe
tar -xzf /tmp/mediapipe-selfie_segmentation-0.1.1675465747.tgz -C /tmp/rewind-mediapipe
REWIND_MEDIAPIPE_DIR=/tmp/rewind-mediapipe/package node tests/research/mediapipe-probe.mjs
```

Opcionalmente `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` selecciona otro Chromium. La herramienta inicia un servidor efímero solo en localhost, expone una lista cerrada de archivos del paquete y bloquea cualquier solicitud externa; no carga medios del usuario. En la copia examinada, SHA-256 de `selfie_segmentation.tflite`: `8d13b7fae74af625c641226813616a2117bd6bca19eb3b75574621fc08557f27`. Esta huella identifica el archivo examinado; por sí sola no acredita procedencia o licencia.
