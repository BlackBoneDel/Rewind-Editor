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
