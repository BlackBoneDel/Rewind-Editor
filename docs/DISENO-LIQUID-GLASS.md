# Capa visual de vidrio para el editor

`src/liquid-glass.css` define los tokens y las clases reutilizables `.glass`, `.glass-pill`, `.glass-panel`, `.btn-icon` y `.clip`, seguidas de adaptaciones sobre la interfaz existente. Inter se distribuye localmente bajo OFL; el timecode conserva IBM Plex Mono para distinguir los ceros tachados. No se modifica la fuente del lienzo ni la composición del vídeo exportado.

## Decisiones de adaptación

- Se conservan todas las funciones actuales y la disposición/redimensionado del usuario. El inspector puede abrirse aun sin un clip porque también da acceso a controles existentes. No se añade un botón de compartir sin una función de compartir proyectos, ni se presentan controles de velocidad o saltos de cinco segundos que el editor no tenía.
- Los controles del visor permanecen visibles para teclado y tacto. Se conserva el transporte móvil y su posición personalizable; no se oculta por inactividad ni se mueve sobre la imagen donde podría tapar los tiradores.
- La biblioteca de medios usa dos columnas cuando dispone de ancho suficiente; Audio mantiene una lista compacta para que los controles de preparación y cancelación queden accesibles. Se conservan las acciones de añadir, vincular y preparar. Las filas de pista mantienen una altura común para que sus etiquetas sigan alineadas al desplazarse y cambiar de orden.
- La línea de tiempo **nunca** usa backdrop-filter, independientemente del número de clips. Los paneles estáticos utilizan `backdrop-filter` y su prefijo WebKit cuando se soporta, y un fondo `rgba(28,28,30,0.92)` en caso contrario. El inspector superpuesto a anchuras intermedias no desenfoca el vídeo. Esto reduce superficies costosas, pero no es una garantía de FPS: depende del dispositivo, la resolución y el navegador.
- Los colores de texto se ajustan por contraste: el botón azul exacto utiliza texto oscuro, y el foco de teclado mantiene un anillo visible. Las preferencias de movimiento reducido desactivan transiciones.

La batería automatizada comprueba interfaz, accesibilidad, edición, reproducción y una línea de tiempo con más de veinte clips sin blur. Se necesitan mediciones con vídeos reales y dispositivos físicos para valorar el rendimiento, en particular Safari y Edge; WebKit/Chromium automatizados no equivalen a esas pruebas.

## Revisión táctil del diseño

- **Aplicado:** el transporte horizontal desplaza sus botones en vez de superponerlos cuando no caben; en móvil se puede deslizar lateralmente para acceder a los controles del extremo. Los controles principales del transporte usan un mínimo de 40 px de ancho; en la cabecera de teléfono vertical los iconos miden al menos 40 px de ancho y 44 px de altura. El acceso a proyectos se conserva en la cabecera y en la navegación móvil; en pantallas muy estrechas se oculta la marca para dejar espacio a los controles.
- **Aplicado:** los paneles móviles superpuestos y el transporte flotante no desenfocan el vídeo que tienen detrás. Se mantienen el fondo oscuro, la posición personalizable y el fallback de las demás superficies.
- **Verificar en dispositivos reales:** legibilidad y manejo del transporte en pantallas pequeñas, teclado virtual al editar texto, giros, lector de pantalla, notch y gestos del sistema. Confirmar también memoria, códecs y exportación con archivos reales; la emulación no certifica una versión concreta de Android o iOS.

- **Aplicado:** durante la preparación o análisis de audio, el estado y la cancelación aparecen junto a las pestañas de la biblioteca, sin tener que buscar al final de una lista desplazable.
