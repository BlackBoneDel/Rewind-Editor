# Rewind Editor

Editor de video local en el navegador. Esta versión es un **primer incremento funcional**, no una implementación completa de Concat. La revisión crítica del plan, con 56 sugerencias, está en [`docs/REVISION-PLAN.md`](docs/REVISION-PLAN.md). El MVP de alcance limitado cierra la fase 1; la fase 2 de fiabilidad y compatibilidad está en curso: véanse las [fases](docs/FASES.md) y la [verificación de fase 2](docs/VERIFICACION-FASE2.md).

## Ejecutar

Requiere Node.js 20.19+ o 22.12+.

```sh
npm install --legacy-peer-deps
npm run dev
```

Abrir la dirección indicada por Vite. En el inicio puedes crear proyectos locales con formato horizontal, vertical o cuadrado y elegir sus fps, o pulsar **Probar con el video incluido** para abrir directamente un clip de tres segundos en la línea de tiempo. El botón **Volver a proyectos** en el editor regresa a la biblioteca; espera a que termine el guardado. El modo de desarrollo requiere el servidor local en ejecución. Para preparar la versión de producción que puede volver a abrirse sin conexión:

```sh
npm run build
npm run preview -- --port 4173
```

Abre `http://localhost:4173/` en un navegador compatible y espera el aviso «Aplicación preparada para abrir sin conexión» en la biblioteca. Después puedes cerrar el servidor y volver a abrir **esa misma dirección y origen**: la interfaz, el exportador y los medios de ejemplo se sirven desde la caché local. La primera preparación requiere servir los archivos localmente; abrir `index.html` directamente con `file://` no está soportado. El navegador puede desactivar o borrar la caché; si ocurre, repite la preparación. Las actualizaciones se activan cuando se cierran las pestañas de la versión anterior. La caché de interfaz no almacena proyectos ni medios del usuario: estos siguen en IndexedDB/OPFS y están sujetos a sus límites y posibles borrados. No se requiere un servidor remoto ni se suben medios.

## Publicar la beta web para otros dispositivos

La vista previa de este entorno es temporal. Para publicar una dirección HTTPS permanente mediante GitHub Pages en un repositorio público, primero incorpora `.github/workflows/deploy-pages.yml` a la rama predeterminada. En **Settings → Pages → Build and deployment**, selecciona **GitHub Actions**. Después ejecuta **Actions → Publicar beta web → Run workflow** desde la rama predeterminada. La dirección exacta aparece en el resultado del despliegue. Es necesario contar con permisos suficientes para configurar Pages y ejecutar Actions; el workflow por sí solo no habilita Pages.

El workflow instala dependencias, ejecuta las pruebas unitarias, compila para la subruta del repositorio y comprueba con Chromium la preparación offline, la muestra, la exportación y la reapertura antes de desplegar. La publicación hace accesibles públicamente los archivos compilados de la aplicación; los medios elegidos en el editor se procesan localmente. Las funciones offline y los códecs siguen dependiendo del navegador. El almacenamiento pertenece al origen exacto: los proyectos de una vista previa no se trasladan automáticamente a la dirección publicada.

Para compilar y probar:

```sh
npm run build
npm test

# Repetir la suite unitaria 80 veces (opcional: npm run test:repeat -- 10):
npm run test:repeat

# Dos campañas de 80 mutaciones independientes en copias temporales:
npm run test:mutation -- docs/INFORME-MUTACIONES-FASE2-CORE.json core
npm run test:mutation -- docs/INFORME-MUTACIONES-FASE2-RECUPERACION.json recovery

# Revisiones focalizadas de límites de copia y relocalización:
npx vitest run src/lib/backup.boundary.test.ts
npm run test:mutation:backup -- docs/INFORME-FASE2-LIMITES.json
npm run test:mutation:relink -- docs/INFORME-MUTACIONES-RELOCALIZACION.json
npm run test:mutation:timeline -- docs/INFORME-MUTACIONES-REGLA.json
npm run test:mutation:storage -- docs/INFORME-MUTACIONES-ALMACENAMIENTO.json
# Pruebas de mutación E2E de exportación; requieren Chromium de Playwright:
npm run test:mutation:export -- docs/INFORME-MUTACIONES-EXPORTACION-E2E.json

# Pruebas de navegador; instala Chromium de Playwright la primera vez:
npx playwright install chromium
npm run test:e2e

# Con el servidor ya iniciado en el puerto 5174, prueba de duración (imagen estática):
npm run test:stress
# Exportación sintética con VFR, mezcla de audio y texto:
REWIND_COMPLEX_SECONDS=60 npm run test:stress:complex
```

La revisión manual incremental, sus riesgos y el primer avance de fase 3 están en [`docs/AUDITORIA-MANUAL.md`](docs/AUDITORIA-MANUAL.md).

La matriz de CI de `.github/workflows/quality.yml` está preparada para Node en Linux, Windows y macOS, y Chromium, Firefox y WebKit en Linux; **su configuración no implica que se hayan ejecutado esos trabajos**. Para seleccionar un motor local, instala el navegador Playwright y establece `REWIND_BROWSER` a `chromium`, `firefox` o `webkit`.

El servidor de desarrollo escucha en `0.0.0.0` y configura COOP/COEP. Para un despliegue real se necesita HTTPS y configurar esas cabeceras en el servidor de producción; no basta la configuración del servidor Vite.

## Qué funciona

- Pantalla inicial con proyectos locales separados y creación de proyectos vacíos en 720p, 1080p, 4K, vertical o cuadrado, a 24, 25, 30, 50 o 60 fps. El proyecto guardado por versiones anteriores aparece en la lista sin migrarlo ni sobrescribirlo. El icono **Vaciar proyecto actual** del editor reemplaza su contenido tras confirmación; para crear uno independiente vuelve primero a proyectos.
- **Probar con el video incluido** crea un proyecto con un clip listo en la línea de tiempo. También se puede añadir desde la biblioteca con «Cargar video de prueba incluido». Es un patrón sintético de 3 segundos, 320×180, 15 fps, VP8/WebM y sin audio; tiene fotogramas diferentes y no requiere descargar un archivo externo. Su reproducción depende del navegador. El proyecto anterior de demostración con imagen y texto permanece disponible si ya estaba guardado.
- Importación local de imagen, video y audio que el navegador sea capaz de abrir; biblioteca con búsqueda y relocalización.
- Clips en pistas de video, audio y texto; agregar pistas, mover clips, seleccionar, dividir, duplicar al final de la misma pista, eliminar y cambiar inicio/duración. Los bordes se pueden recortar arrastrando o con las flechas del teclado.
- Imán opcional para ajustar al cabezal y a bordes cercanos. El modo ripple desplaza clips posteriores **de la misma pista** al recortar el final o eliminar; rechaza ediciones ambiguas con clips superpuestos. La herramienta **Cerrar hueco anterior en esta pista** mueve el clip seleccionado y los posteriores de esa pista hasta el final más cercano anterior, conservando sus distancias. Rechaza la operación si un clip anterior se solapa con el seleccionado; no desplaza otras pistas.
- Transformación básica, opacidad, volumen, texto y color. El texto se puede crear con clic derecho en el visor, editar con un clic y desplazar arrastrando; su posición también se ajusta numéricamente. Los controles de composición permiten ordenar clips visuales individuales o pistas completas. El orden individual se conserva en el proyecto; para reordenar pistas completas hay que restablecerlo primero (se puede deshacer). Los clips nuevos se insertan según el orden por pista cercano, y las versiones anteriores pueden ignorar el orden individual. Fotogramas clave lineales de posición, escala, rotación y opacidad, compartidos por visor y exportación. Deshacer/rehacer y controles de bloqueo/visibilidad/silencio de pista. Un botón añade fundidos lineales de opacidad con duración configurable, limitada a media duración del clip y sin sustituir claves existentes. No es una transición cruzada ni afecta al audio.
- Seis estilos de color para imágenes y videos y controles de brillo, contraste, saturación, escala de grises, sepia y desenfoque. En **Efectos** también se pueden crear entradas lineales para texto, imágenes y video: aparecer, desde los cuatro lados y acercar. La duración y, para desplazamientos, la distancia son configurables; las entradas crean claves editables, no sustituyen claves de la misma propiedad y no modifican audio.
- El texto puede tener un fondo tipo burbuja, con color y ancho configurables. Se desplaza, escala y anima con el clip; tanto con burbuja como sin ella, las líneas largas se recortan y pueden dividirse manualmente con saltos de línea; no hay ajuste automático. Los estilos se aplican en vista previa y exportación; el desenfoque se expresa en píxeles del proyecto.
- Reproducción, cabezal, navegación por frames o por el borde anterior/siguiente de clips en cualquier pista. El visor tiene zoom y botón Ajustar; los controles se pueden arrastrar por la ventana con el asa o mover con las flechas (Mayús para pasos mayores), se recuerdan en el navegador y pueden restablecerse; la línea de tiempo tiene altura y zoom configurables, barras de desplazamiento, herramienta de mano y regla navegable con marcas de hasta milisegundos. El inspector permite cambiar un clip a otra pista compatible desbloqueada sin cambiar su tiempo.
- En **Efectos**, seis salidas permiten desaparecer, desplazarse hacia los cuatro lados o alejarse al final de imagen, vídeo o texto. Admiten duración y, para desplazamientos, distancia; crean claves editables sin sustituir las existentes en esa propiedad ni cambiar el audio. Si se recorta el clip después, las claves no se recalculan automáticamente.
- **Transiciones** ofrece disolución y dieciséis barridos entre pistas (cuatro rectos, cuatro diagonales, tres desde el centro y cinco iris). Se necesita un clip de imagen o video delantero que continúe después de un único clip visual inferior; ambos deben estar visibles, con opacidad 100 %, sin claves de opacidad ni otro barrido, y no puede haber otros clips en esa pista o detrás durante el cruce. Añade una pista de video, cambia de pista desde el inspector y usa los controles de composición para colocarla delante. La disolución crea claves de opacidad con duración ajustable limitada al solapamiento; el barrido revela el clip delantero durante una duración configurable limitada al solapamiento. No mueven clips ni modifican audio. No se recalculan si cambia el solapamiento: deshaz la disolución o quita el barrido y vuelve a aplicarlos. Los proyectos que usan los barridos nuevos pueden no abrirse en versiones anteriores del editor; conserva una copia de seguridad.
- En **Transiciones**, «Cubrir» desplaza el clip visual frontal desde cualquiera de los cuatro lados durante el solapamiento (el clip inferior no se mueve). La duración se limita al cruce y se crean dos claves de posición editables sin cambiar el audio. No se aplica si ya hay claves en ese eje, escala o rotación; no se recalcula al cambiar el solapamiento. Es una cubierta, no un empuje ni el catálogo completo de PowerPoint o Concat.
- La transición **Zoom y disolución** acerca o aleja el clip entrante mientras aparece sobre el inferior; permite ajustar la duración dentro del solapamiento. Crea claves de escala y opacidad sin sustituir claves previas de esas propiedades y sin modificar audio. No se adapta automáticamente si se cambia el cruce.
- **Giro y disolución** hace girar media vuelta el clip entrante en sentido horario o antihorario mientras aparece. Duración limitada al cruce, claves editables de rotación y opacidad, sin sustituir las existentes ni cambiar audio; tampoco se recalcula al mover clips.
- **Empuje** mueve el clip entrante y el saliente en cuatro direcciones, con duración ajustable limitada al solapamiento y claves de posición editables en ambos; el audio no cambia. Se necesitan ambas pistas desbloqueadas y clips centrados, sin escala, rotación ni claves de transformación existentes. Los cambios posteriores de tiempos no recalculan la transición.
- La biblioteca **Audio** tiene un volumen de escucha entre 0 y 100 % que multiplica el volumen de cada clip durante la vista previa. Es temporal y no cambia el proyecto ni la exportación; para el resultado exportado se ajusta el volumen de cada clip en el inspector.
- En **Inspector → Audio**, los clips de audio y video admiten claves lineales de volumen y un fundido de entrada y salida configurable. Las claves se guardan en segundos del contenido y sobreviven al dividir o recortar, sin recalcular el fundido automáticamente; no se sustituyen claves existentes. Se pueden eliminar por separado o todas a la vez, recuperando el nivel base. La vista previa actualiza el volumen al ritmo del visor; la exportación interpola cada muestra. Las versiones anteriores del editor pueden rechazar proyectos con claves de volumen: conserva una copia antes de abrirlos en otra versión.
- Al añadir audio, WAV PCM pequeños elegibles pueden prepararse en memoria para reutilizar sus muestras durante la exportación; también se pueden preparar, cancelar o liberar desde **Audio**; la biblioteca identifica los archivos preparados y permite liberar cada uno por separado. Cada archivo admite hasta 10 segundos, 2 MiB de entrada y 2 MiB de muestras decodificadas (la duración real admisible puede ser menor según canales y frecuencia), mono o estéreo, entre 8 y 48 kHz. Se retienen hasta tres audios y 4 MiB de muestras; al superar cualquiera de esos límites se descarta el menos recientemente preparado. Durante la preparación puede usarse memoria adicional para el audio en curso y el decodificador. Se valida el contenido real y se descartan medios discontinuos o no compatibles. La preparación no modifica ni sube los originales, no se guarda entre sesiones y se cancela al reproducir o exportar si aún está en curso. Sin preparación, cada clip abre su decodificador cuando se necesita; los clips simultáneos pueden necesitar varios. La mejora de velocidad depende del proyecto y no está garantizada.
- Guardado del proyecto en IndexedDB; medios en OPFS si está disponible o IndexedDB como alternativa. Al guardar cambios se conserva una única versión anterior del proyecto en la misma transacción. Si el proyecto guardado resulta inválido, la alerta permite descargarlo sin validar y, previa confirmación, intentar recuperar esa versión anterior. La versión anterior puede no existir y no incluye una copia separada de los medios; algunos podrían faltar. Los datos quedan sujetos a cuota y políticas del navegador. Con Web Locks, solo una pestaña del mismo origen puede editar; sin esa API se muestra un aviso y debes usar una sola pestaña. El navegador puede advertir al cerrar con cambios pendientes, pero no garantiza evitar pérdidas ante cierres forzados.
- Desde la biblioteca, **Descargar copia completa** y **Restaurar copia completa** usan el formato propio `.rewindpack`, sin compresión, que incluye proyecto y medios disponibles. Máximo 256 MiB por copia. Se verifica SHA-256 de cada medio antes de restaurar; no es cifrado ni una firma de autenticidad. Al crear o restaurar se rechazan medios marcados sin vincular y discrepancias entre la huella del proyecto y la del archivo; las copias antiguas sin huella de proyecto siguen admitiéndose si su índice y bytes son válidos. Una copia antigua con referencias contradictorias ya no se restaura: conserva el original. Restaurar reemplaza el proyecto abierto y utiliza nuevos identificadores para los medios. Guarda una copia anterior antes de restaurar y espera a que termine el guardado local.
- Exportación local WebM (VP9 o VP8 según compatibilidad, audio Opus si hay pistas de audio), a la resolución del proyecto o a alturas de 720, 1080 y 2160 píxeles, sujetas a que el navegador admita la configuración. Los proyectos nuevos seleccionan inicialmente la resolución del lienzo; el proyecto anterior conserva 720 px por defecto. Se respeta la relación de aspecto, de modo que 2160 px de alto solo equivale a 4K en un proyecto 16:9. Usa Mediabunny y WebCodecs; la salida es de 8 bits. En navegadores compatibles se escribe progresivamente al destino elegido; en otros se crea el archivo en memoria antes de descargarlo.
- Exportación e importación del JSON propio de Rewind. **El JSON no incluye los medios**. Los medios nuevos incorporan una huella SHA-256 calculada localmente de forma incremental: al abrir el JSON se compara con el contenido disponible antes de reutilizarlo. Los JSON antiguos sin huella y los medios que no coincidan requieren vinculación explícita; al volver a vincular se utiliza el archivo elegido, sin verificar que sea el original. La huella no es una firma ni autentica el origen del proyecto. No es un respaldo autocontenido ni un proyecto Concat.

El proyecto de ejemplo usa una imagen generada para esta aplicación; no es material de Concat.

## Límites y trabajo pendiente

- Aún no hay paridad con Concat ni importación/exportación de su formato. Tampoco hay motor Rust/WASM, editor de curvas Bézier, catálogo avanzado de efectos o transiciones, proxies, waveforms, IA, MCP, WebGPU o render en workers.
- La exportación WebM requiere soporte de los códecs implicados; no se ofrece H.264/HEVC/AV1 ni 10-bit; 2160p no está garantizado en todos los equipos. Si un archivo presentado como audio no contiene una pista de audio, la exportación informa del error. La ruta de exportación utiliza lienzo y decodificación en el contexto principal y puede ser lenta en proyectos grandes. Por seguridad, se rechaza una salida que exceda 16384 píxeles en cualquier dimensión.
- Los filtros dependen de la compatibilidad del navegador con CSS y Canvas 2D; la apariencia puede variar ligeramente entre preview y exportación.
- El preview usa elementos multimedia del navegador y un reloj de interfaz; la precisión de frame y la sincronización en medios VFR no se han validado para uso profesional.
- La línea de tiempo está limitada a **24 horas**; es un límite de esta implementación, no una garantía de exportación a esa duración. Se rechazan ediciones y proyectos que lo excedan. Si un proyecto almacenado anteriormente supera el límite, no se sobrescribe y se ofrece descargar sus datos sin validar como JSON, sin medios. Las copias `.rewindpack` antiguas que superen el límite no se pueden restaurar en esta versión; conserva el archivo original. Un medio de más de 24 horas puede importarse, pero no añadirse completo a la línea de tiempo.
- Las pistas pueden superponerse; ripple solo afecta la misma pista y no enlaza ni desplaza otras pistas. El recorte izquierdo no ejecuta ripple. El historial se guarda en memoria de sesión.
- La lectura inicial de metadatos de audio/vídeo al importar, las consultas de compatibilidad VP9/VP8/Opus y la decodificación durante la exportación tienen límites de espera de 15 segundos por operación; en equipos lentos podrían rechazar un formato que sí funciona con más tiempo. Cancelar o agotar el plazo deja de esperar, pero no garantiza detener una consulta interna del navegador; si vuelve a atascarse, recarga la pestaña. El audio Vorbis se decodifica localmente por paquetes mediante WASM para evitar un bloqueo observado en WebKit automatizado. La alternativa admite mono y estéreo, limita los paquetes y cabeceras a 128 KiB y rechaza algunas discontinuidades que no puede sincronizar con seguridad. Su compatibilidad depende también del contenedor, vídeo y navegador; no se ha validado para todos los medios.
- Cuando IndexedDB rechaza específicamente el almacenamiento de Blob y OPFS no está disponible, se intenta una representación binaria atómica con límite de 64 MiB por medio; esta alternativa requiere memoria adicional. Otros errores, como cuota, no se reintentan por esa vía.
- El navegador puede eliminar el almacenamiento local; conserva originales y copias completas en otro lugar. Los proyectos pertenecen al origen exacto y al perfil del navegador: cambiar de dirección, perfil o dispositivo no los traslada. Eliminar un proyecto desde inicio requiere confirmación y Web Locks, borra su estado y versiones anteriores, pero conserva los medios locales para no romper otros proyectos; esos archivos pueden seguir ocupando cuota. La copia tiene límite de 256 MiB y calcula hashes leyendo cada archivo en memoria; el arranque offline depende de haber preparado la caché de producción y de que el navegador la conserve. Si falla la limpieza tras una restauración interrumpida pueden quedar archivos huérfanos. Las versiones anteriores y los datos archivados durante la recuperación ocupan cuota local y no sustituyen una copia externa; no se eliminan automáticamente los archivos de recuperación.
- La relocalización verifica tipo y duración necesaria, pero no demuestra que el archivo sea idéntico al original. Los proyectos locales antiguos sin huella y los JSON antiguos requieren vinculación explícita. Si queda un archivo local, se puede descargar sin verificar desde la biblioteca para inspeccionarlo y elegirlo manualmente; podría no ser el original. Las pruebas VFR y de audio son limitadas; se verificaron exportaciones sintéticas largas, pero faltan más medios y códecs y pruebas en otros motores y sistemas operativos.
- No hay límites comerciales ni marcas de agua, pero sí restricciones reales de códecs, memoria, cuota y navegador.

## Privacidad y licencias

Los medios se procesan localmente y no se suben por la aplicación. Las dependencias se listan en `package-lock.json`; Mediabunny se distribuye bajo MPL-2.0. El decodificador Vorbis usa `@wasm-audio-decoders/ogg-vorbis` (MIT según el paquete), `codec-parser` (LGPL-3.0-or-later), libvorbis y libogg (licencias BSD). Sus avisos se distribuyen en `public/licenses`; el código exacto de `codec-parser` puede obtenerse con `npm pack codec-parser@2.5.0` y sustituirse y recompilarse con este proyecto. Las fuentes del decodificador se encuentran en https://github.com/eshaz/wasm-audio-decoders y las de sus bibliotecas en https://github.com/xiph/vorbis y https://github.com/xiph/ogg. Esta versión no incluye código de Concat. La posible reutilización futura de su código requiere cumplir AGPL-3.0-or-later y las licencias de terceros.
