# Fases de Rewind Editor

Estas fases son una hoja de ruta de este repositorio, no una afirmación de paridad con Concat.

## Fase 1 — MVP local y núcleo de edición: cerrada con alcance limitado

El flujo básico está implementado: proyecto de ejemplo o vacío, importación local de medios, clips y pistas, recorte/división, imán y ripple por pista, keyframes lineales, ajustes de color, vista previa, deshacer/rehacer, guardado local y exportación WebM. La fase incluye la verificación documentada en [VERIFICACION.md](VERIFICACION.md).

**Cierre de incremento, no certificación de producción.** El guardado del navegador puede borrarse; el JSON no incluye medios; la precisión de video/audio no está validada profesionalmente; la compatibilidad de códecs depende del equipo. La evaluación de mutaciones se limita a cuatro módulos del núcleo y conserva mutantes supervivientes.

## Fase 2 — Fiabilidad, compatibilidad y recuperación: en curso

Implementado y probado en el alcance documentado: copia autocontenida `.rewindpack` de hasta 256 MiB con verificación SHA-256 de medios, restauración con identificadores nuevos, bloqueo de escritura entre pestañas cuando está disponible Web Locks, aviso si falta, detección de cuota, límite de espera en la apertura de IndexedDB, consulta y solicitud explícita de persistencia del navegador, y protección de un proyecto guardado inválido y recuperación explícita de la última versión anterior del proyecto, con escritura atómica en IndexedDB. La relocalización comprueba tipo y duración requerida, emplea un nuevo identificador y admite deshacer/rehacer. Importación y relocalización rechazan los resultados asíncronos si cambió el proyecto. Se limita la línea de tiempo a 24 horas y se protege el proyecto guardado si excede ese límite; véase la advertencia de compatibilidad en README. Se corrigió una exportación VFR cuyo primer frame tiene timestamp positivo. Véase [VERIFICACION-FASE2.md](VERIFICACION-FASE2.md).

**No se declara cerrada aún.** Faltan pruebas reales en otros motores y sistemas operativos, sobre más archivos/códecs, validación de sincronización profesional y accesibilidad más amplia. La copia mantiene límites de memoria/tamaño y aún no hay recuperación transaccional completa ante cualquier cierre inesperado. Se verificó también una exportación sintética de 90 s con video VFR, audio y texto (véase [INFORME-USABILIDAD.md](INFORME-USABILIDAD.md)), pero no demuestra estabilidad para todos los proyectos largos ni sincronía profesional.

## Fase 3 — Capacidades avanzadas: primer incremento, en curso

Implementados incrementos de edición, formatos y herramientas de interfaz (incluidos tiradores de escala y rotación de imagen, vídeo y texto, y ancho de texto en el visor), además de formas básicas rasterizadas en PNG, eliminación revisable de fondos uniformes en imágenes y detección revisable de silencios en clips de audio (umbral RMS, márgenes, selección, escucha y deshacer; límites y pruebas en [INFORME-USABILIDAD.md](INFORME-USABILIDAD.md)). Ya existen incrementos de transiciones, formas de onda por bloques para audios y pistas de audio de vídeos elegibles, vistas ligeras temporales para imágenes y vídeos elegibles, incluidos algunos con una pista de audio, y procesamiento en workers para tareas concretas; quedan por ampliar y validar formatos, herramientas, proxies de vídeo de mayor duración y fuentes de audio más variadas, rendimiento y procesamiento en workers. No está cerrada; resultados y límites en [AUDITORIA-MANUAL.md](AUDITORIA-MANUAL.md).

## Fase 4 — IA local e interoperabilidad: experimental, no cerrada

Hay una primera integración experimental y acotada de segmentación de personas en imágenes, con pruebas puntuales en Chromium y primera ejecución offline; no es segmentación general ni de vídeo. Fuentes, licencias, telemetría bloqueada, límites y pruebas pendientes se detallan en [INVESTIGACION-IA-LOCAL.md](INVESTIGACION-IA-LOCAL.md). Hay también una inspección superficial y de solo lectura de determinados marcadores JSON de Concat, sin importar ni validar proyectos ([alcance](INTEROPERABILIDAD-CONCAT.md)). Falta verificar más navegadores y casos reales, y evaluar interoperabilidad y comparación con Concat. El resto de esta fase no está implementado.

El [laboratorio de asistente](EXPERIMENTO-ASISTENTE.md) es una beta limitada por reglas con confirmación y deshacer. También incluye una transcripción experimental de WAV o grabación voluntaria con un modelo Whisper aportado por la persona; se probó puntualmente en Chromium y sin conexión. También ofrece comparación visual heurística de muestras de un clip para sugerir puntos de revisión, sin analizar semántica ni modificar el montaje. No contiene un modelo multimodal ni escucha continua. El documento compara candidatos y describe los pasos pendientes de entrenamiento, privacidad y evaluación.
