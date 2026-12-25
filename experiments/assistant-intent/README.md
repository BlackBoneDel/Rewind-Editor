# Experimento aislado de clasificación de órdenes

Este es un **experimento de texto**, no es un asistente multimodal, no procesa voz o imágenes, no se importa en el editor y no ejecuta ni prepara ninguna acción. Aprende conteos de trigramas de caracteres mediante Naive Bayes multinomial con suavizado de Laplace a partir de un corpus sintético pequeño. No usa red ni recopila datos del usuario. El corpus fue redactado para este experimento y no contiene proyectos ni grabaciones reales. Las puntuaciones normalizadas del modelo no están calibradas: **no son una medida fiable de confianza**.

## Reproducir

Con Node.js 20.19+ o 22.12+:

```sh
npm run experiment:assistant
node --test experiments/assistant-intent/intent-model.test.mjs
npx vitest run src/core/assistant-evaluation.test.ts
```

La ejecución imprime los conteos, las matrices esperado/observado y los resultados por familia. Es determinista: no usa semilla, GPU ni descargas. Entrena desde cero en memoria, sin guardar pesos, a partir de las 78 frases de entrenamiento; evalúa 42 frases reservadas. Las clases son `split`, `close-gap`, `marker` y `none`, donde `none` incluye negaciones, peticiones combinadas y solicitudes fuera del vocabulario. La validación rechaza duplicados normalizados y una misma familia en ambas particiones. La separación por familia es **manual** y quedan palabras y estructuras compartidas: esto no demuestra independencia semántica, precisión con usuarios ni resistencia a inyecciones. El tamaño no permite estimaciones estadísticas generales.

## Resultado observado con este corpus

El clasificador acertó 29/42 casos reservados y propuso una acción para **12 de 24** casos que debían abstenerse: 5/8 negaciones, 3/8 órdenes combinadas y 4/8 consultas ajenas. En particular, el porcentaje global oculta errores graves. En el mismo conjunto, el intérprete cerrado actual rechazó los 24 casos `none`, pero también rechazó las 18 solicitudes sencillas reservadas, que no coinciden con su vocabulario explícito. Estos resultados no son una comparación representativa del uso real; muestran el equilibrio entre cobertura y seguridad en estas frases elegidas.

**Decisión: no integrar este modelo en la aplicación.** Incluso una confirmación no compensa tratar una negación como una orden. Antes de experimentar con inferencia dentro del editor se necesitan datos diversos con licencia y consentimiento, particiones independientes, evaluación adversarial y un validador de acciones separado. Un modelo visual o de audio requiere además sus propias mediciones y controles. El experimento no afirma entrenamiento de un modelo generativo, adaptación de Whisper, comprensión de vídeo ni rendimiento en un dispositivo físico.
