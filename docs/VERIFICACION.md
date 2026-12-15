# Verificación de la fase 1

Resultados de la campaña de esta sesión, en Linux x86-64, con las dependencias instaladas del repositorio. Las repeticiones no son pruebas diferentes y los resultados no garantizan ausencia de errores.

## Repeticiones y mutaciones

- Se ejecutó la suite unitaria **80 veces con 57 pruebas en cada ejecución**, todas aprobadas: 4.560 ejecuciones individuales. Antes hubo otras dos rondas de 80 con versiones anteriores de la suite (45 y 55 pruebas), también aprobadas.
- Se ejecutaron tres campañas de 80 mutaciones independientes de operadores sobre copias temporales de cuatro módulos. Tras agregar pruebas para cubrir vacíos detectados, la campaña final detectó **75/80**, con **5 supervivientes** y **0 inválidas/incompletas**. La primera detectó 58 y la segunda 73. No se modifica el código fuente original durante la campaña.
- [Informe de mutaciones](INFORME-MUTACIONES.json): operadores, posición, resultado y hashes del código y de las pruebas. No equivale a un porcentaje de calidad global: solo muestrea 20 operadores por módulo y no incluye interfaz, almacenamiento ni exportación. Un superviviente puede ser equivalente o revelar un caso no cubierto; no se han clasificado formalmente todos.
- Los supervivientes actuales incluyen límites de tolerancia temporal/imán/ripple, el criterio de bloqueo al eliminar una clave y un caso de comprobación de matrices en ajustes. Deben analizarse en la fase 2.

Reproducir:

```sh
npm run test:repeat -- 80
npm run test:mutation -- docs/INFORME-MUTACIONES.json
```

La herramienta de mutación exige una línea base aprobada; contabiliza como detección una prueba fallida, pero no un error de carga, timeout o suite incompleta. Reescribir el informe actualiza sus resultados. El código y las pruebas originales permanecen intactos.

## Entornos comprobados

- Node.js 20.20.2, 22.22.3 y 24.24.0: pruebas unitarias aprobadas. Compilación también comprobada en las tres versiones.
- Chromium 158 en Linux, sin interfaz gráfica: **11/11 pruebas Playwright**. Incluyen edición, persistencia, exportación WebM y comprobación de píxeles; tamaños de ventana de escritorio, tableta y móvil; ausencia simulada de OPFS (alternativa IndexedDB) y ausencia simulada de WebCodecs (mensaje de error).
- Los tamaños de ventana y APIs simuladas no son dispositivos ni navegadores diferentes. No se han probado Firefox, Safari, sistemas operativos distintos de Linux ni hardware móvil real en esta campaña.

La compilación conserva un aviso de Vite por un módulo de exportación superior a 500 kB. Véase el README para más límites funcionales.
