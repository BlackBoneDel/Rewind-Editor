# Adaptación móvil e instalación en pantalla de inicio

Rewind es una aplicación web local, no una aplicación nativa. La vista estrecha conserva visor, línea de tiempo y controles existentes y añade una barra táctil de acceso a inicio, biblioteca, importación e inspector. En un teléfono horizontal y de poca altura la barra pasa al lateral y el visor y la línea de tiempo quedan uno junto al otro. La altura de la línea de tiempo se ajusta en vertical o en escritorio; en horizontal corto se distribuye automáticamente. La línea de tiempo y las barras de herramientas pueden desplazarse de forma independiente. En una pantalla táctil estrecha, desliza horizontalmente la barra de controles del visor para acceder a todas las acciones de reproducción; los botones no se superponen.

## Añadir a inicio

- **iPhone/iPad:** en un navegador compatible, abre Compartir → «Añadir a pantalla de inicio». Si se ofrece «Abrir como app», déjalo activado. La denominación exacta depende de la versión; el navegador no garantiza una ventana de instalación automática.
- **Android:** abre el menú del navegador → «Instalar aplicación» o «Añadir a pantalla de inicio». El resultado puede ser una aplicación web o un acceso directo, según navegador y dispositivo.
- Se necesita HTTPS para las capacidades de instalación y almacenamiento seguro en producción. El manifiesto usa `standalone` y rutas relativas para funcionar también bajo `/Rewind-Editor/`. Su identidad se deriva de `start_url` (se mantiene estable mientras no cambie esa URL); el miembro `id` no se fija a `./` porque se resolvería contra la raíz del origen. Incluye iconos PNG 192/512, uno adaptable y el icono de Apple.
- Una vez preparada la aplicación sin conexión, el shell y los recursos incluidos pueden cargarse offline. La instalación no equivale a una copia de seguridad y no garantiza que todas las funciones, códecs o servicios experimentales funcionen sin conexión o en todos los móviles.

## Proyectos y seguridad de datos

Los proyectos y medios siguen en el dispositivo. **El almacenamiento de la app añadida a inicio puede estar separado del navegador**, en particular en iOS. Antes de instalar o cambiar de navegador, exporta desde el editor una copia `.rewindpack` y guárdala fuera del dispositivo; puedes restaurarla en el otro entorno. El límite de copia completa es 256 MiB y el JSON por sí solo no contiene los medios. La cuota, la persistencia y la eliminación de datos dependen del navegador y del espacio disponible: ni la pantalla de inicio ni el modo offline sustituyen una copia externa.

La grabación, acceso a medios, reproducción, WebCodecs, descarga de archivos, memoria y tiempo de exportación dependen del navegador y del teléfono. Rewind informa cuando una capacidad no está disponible; no se ha certificado la exportación de todos los formatos en móviles. La compatibilidad WebKit automatizada no equivale a Safari en un iPhone físico.

## Comprobación en dispositivos reales

1. En Android con Chrome y en iPhone con Safari, abrir la URL de Pages por HTTPS, crear un proyecto, importar un vídeo y un audio propios, reproducir, seleccionar y recortar con el dedo, desplazar herramientas y línea de tiempo, y exportar un proyecto corto. Probar permisos y cancelación de selectores de archivos.
2. Probar retrato y horizontal, giro mientras un panel está abierto, pantalla pequeña, teclado virtual, notch/isla y gesto de inicio. Comprobar que no tapen botones, que los paneles se puedan cerrar y que los cuadros de diálogo y su botón de cierre sean accesibles.
3. Guardar una copia externa, instalar desde el menú del navegador, abrir el icono y comprobar almacenamiento: si los proyectos no aparecen, restaurar una copia y verificar sus medios. No borrar el original hasta comprobar la restauración.
4. Esperar el aviso de preparación sin conexión, cerrar y volver a abrir con modo avión, crear o reabrir un proyecto ya disponible y comprobar los límites del dispositivo. Volver a conectar y comprobar la actualización de la app; no interrumpir un trabajo para forzarla.
5. Probar con lector de pantalla, ampliación del sistema, teclado externo si se usa y accesibilidad del foco; probar falta de espacio, segundo editor abierto y la recuperación sin eliminar originales.

Las pruebas automatizadas emulan dimensiones y tacto, manifiesto, navegación, importación y apertura offline en subruta, pero no demuestran instalación del sistema, interacción con teclado físico/virtual, uso de memoria o códecs de teléfonos reales.

## Referencias consultadas

- [MDN: requisitos de instalación y diferencias por navegador](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) y [resolución de identidad del manifiesto](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/id).
- [web.dev: instalación en iOS y Android](https://web.dev/learn/pwa/installation) y [diseño de áreas seguras](https://web.dev/learn/pwa/app-design).
- [web.dev: zona segura de iconos adaptables](https://web.dev/articles/maskable-icon) y [manifiesto web](https://web.dev/learn/pwa/web-app-manifest).
- [WebKit: comportamiento de apps añadidas a inicio en iOS 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/) y [aislamiento del almacenamiento de Home Screen](https://webkit.org/tracking-prevention/).
- [WebKit: cuotas, persistencia y posible eliminación de datos](https://webkit.org/blog/14403/updates-to-storage-policy/).
