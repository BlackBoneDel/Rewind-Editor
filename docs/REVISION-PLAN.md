# Revisión crítica y decisiones de ingeniería

Esta revisión cuestiona el plan maestro anterior. Son decisiones y propuestas, no afirmaciones de que todas estén implementadas. Referencia de Concat auditada: `1fe16cc335555518fa70e2954cc6adb39f2d7833`.

## Alcance y datos
1. No confundir un MVP funcional con paridad total: publicar una matriz de capacidades reales.
2. Elegir un flujo vertical completo antes de construir catálogos de funciones aisladas.
3. Fijar versión de referencia de Concat y repetir el inventario al actualizarla.
4. Mantener los originales separados de proxies y cachés regenerables.
5. Nunca afirmar compatibilidad de formato Concat sin pruebas de ida y vuelta.
6. Preservar campos desconocidos o bloquear la edición que pueda destruirlos.
7. Reubicar explícitamente medios perdidos, sin confiar en rutas nativas inaccesibles.
8. Documentar la precisión temporal y probar tasas racionales antes de declarar cortes exactos.
9. Mantener una revisión monotónica del documento para rechazar resultados asíncronos obsoletos.
10. Definir de forma única intervalos temporales semiabiertos para cortes y superposiciones.

## Persistencia y seguridad
11. Solicitar persistencia del navegador, sin prometer que se conceda.
12. Tratar IndexedDB y OPFS como almacenamiento sujeto a cuota y borrado del usuario.
13. Mantener una copia portable explícita para recuperación fuera del navegador.
14. Validar proyectos importados antes de sustituir el documento abierto.
15. No guardar tokens ni referencias de voz en registros.
16. Gestionar cuota insuficiente y errores de almacenamiento de forma visible.
17. No asumir que un cierre inesperado deja una escritura parcial válida.
18. Usar una sola autoridad de escritura por proyecto y prevenir conflictos entre pestañas.
19. Mantener Content Security Policy, aislamiento de origen y permisos mínimos.
20. Auditar licencias AGPL, MPL, FFmpeg, fuentes, modelos y patentes por separado.

## Medios y rendimiento
21. No asumir un límite de memoria universal de 2–4 GB.
22. Decodificar por rango y limitar explícitamente colas y recursos en vuelo.
23. Liberar VideoFrame, AudioData y bitmaps tan pronto como termine su uso.
24. Medir y adaptar presupuestos a resolución, dispositivo y presión de memoria.
25. Diferenciar keyframes del códec de keyframes de animación.
26. Probar seek por timestamps de presentación, VFR, B-frames y GOP largos.
27. Evitar cargar audio largo completo en un único AudioBuffer.
28. Aplicar backpressure al encoder y escribir progresivamente cuando sea posible.
29. Tratar isConfigSupported como detección, no garantía de hardware.
30. No prometer 10-bit/HDR sin validar composición, metadata, encoder y muxer.
31. No usar ffmpeg.wasm como solución universal ni afirmar que cualquier build es FFmpeg 7+.
32. Pausar trabajos no esenciales cuando compitan con reproducción o exportación.
33. Prever suspensión de pestañas y cancelación explícita de exportaciones.
34. Probar la recuperación tras device.lost y pérdida de contexto WebGL.
35. No omitir efectos sin aviso cuando el fallback CPU no los implemente.

## Audio, IA y agentes
36. Sincronizar audio y video con una fuente de tiempo explícita y probar deriva.
37. Mantener estado DSP entre bloques de exportación para evitar discontinuidades.
38. Verificar modelos completos: preprocesamiento, operadores, postprocesamiento y calidad.
39. No asumir que q4 o fp16 son siempre más rápidos o compatibles.
40. Verificar hash, licencia y procedencia de cada modelo descargado.
41. Tratar tiempos de subtítulos por palabra como estimaciones editables.
42. Requerir consentimiento explícito para clonación y permitir borrar referencias.
43. Recordar que BroadcastChannel no conecta una pestaña a un proceso externo.
44. Mantener MCP desactivado por defecto, con autenticación, permisos y revocación.
45. Probar permisos de loopback, Host y Origin sin debilitar el sandbox.
46. Validar acciones de agentes mediante los mismos comandos que usa la interfaz.
47. Rechazar instrucciones no confiables incluidas en medios o metadatos.

## UX y verificación
48. Reemplazar botones decorativos por acciones funcionales o estado «próximamente» explícito.
49. Mostrar qué se guarda localmente, qué se exporta y qué no está disponible offline.
50. Permitir trabajar con teclado, foco visible y alternativas al arrastre.
51. Respetar movimiento reducido, contraste y escalado del navegador.
52. Probar una pantalla pequeña sin ocultar las acciones esenciales.
53. Medir rendimiento en dispositivos de referencia, no extrapolar cifras universales.
54. Automatizar pruebas del modelo, persistencia, errores y exportación.
55. Informar claramente funciones aún no implementadas en vez de simularlas.
56. Priorizar restauración y exportación reales sobre inventar datos de ejemplo como si fueran del usuario.
