# Medios sintéticos de prueba

Los medios sintéticos enumerados a continuación fueron generados para el repositorio. La fotografía de prueba de segmentación, descrita al final, procede de una fuente externa.

- `vfr-audio.webm`: muestra VP8/Opus corta de frecuencia de fotogramas variable y tono, usada junto con `tono.wav` (tono de 660 Hz).
- `sync-flash.webm`: 3 segundos, VP8 320×180/30 fps y Opus 48 kHz; destello blanco y tono de 1 kHz entre los segundos 1,0 y 1,2 de la fuente. El contenedor presenta timestamps iniciales positivos/negativos por la codificación y el pre-skip. Se emplea para comprobar una tolerancia de 50 ms en casos concretos, no para certificar sincronía profesional.
- `solo-video.webm`: video VP8 sin ninguna pista de audio. Las pruebas lo presentan intencionadamente con MIME `audio/webm` para verificar que no se exporte silenciosamente como si tuviera audio.

Ejemplo de regeneración de los dos últimos con un FFmpeg que incluya `libvpx` y `libopus` (la salida puede variar según versión):

```sh
ffmpeg -y -f lavfi -i "color=c=black:s=320x180:r=30:d=3,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(t,1)*lt(t,1.2)'" -f lavfi -i "aevalsrc='if(gte(t,1)*lt(t,1.2),0.6*sin(2*PI*1000*t),0)':s=48000:d=3" -c:v libvpx -deadline good -cpu-used 2 -g 30 -b:v 200k -c:a libopus -b:a 96k -shortest tests/fixtures/sync-flash.webm
ffmpeg -y -f lavfi -i 'color=c=black:s=160x90:r=10:d=1' -an -c:v libvpx -deadline good -cpu-used 2 -b:v 100k tests/fixtures/solo-video.webm
```

También se incluyen muestras de dos segundos con video `testsrc2` de 320×180/24 fps y tono de 440 Hz a 44,1 kHz: `h264-aac.mp4` (H.264/AAC) y `vp9-vorbis.webm` (VP9/Vorbis). `tono-44100.mp3` contiene un tono de 660 Hz a 44,1 kHz. Fueron generadas con FFmpeg y sus codificadores `libx264`, `aac`, `libvpx-vp9`, `libvorbis` y `libmp3lame`; la reproducción y la decodificación están sujetas al navegador.

```sh
ffmpeg -y -f lavfi -i 'testsrc2=size=320x180:rate=24:duration=2' -f lavfi -i 'sine=frequency=440:sample_rate=44100:duration=2' -c:v libx264 -pix_fmt yuv420p -preset fast -g 24 -c:a aac -b:a 96k -movflags +faststart -shortest tests/fixtures/h264-aac.mp4
ffmpeg -y -f lavfi -i 'testsrc2=size=320x180:rate=24:duration=2' -f lavfi -i 'sine=frequency=440:sample_rate=44100:duration=2' -c:v libvpx-vp9 -pix_fmt yuv420p -deadline good -cpu-used 3 -b:v 300k -c:a libvorbis -b:a 96k -shortest tests/fixtures/vp9-vorbis.webm
ffmpeg -y -f lavfi -i 'sine=frequency=660:sample_rate=44100:duration=2' -c:a libmp3lame -b:a 128k tests/fixtures/tono-44100.mp3
```

- `positive-offset.webm`: VP8/Opus sintético con primera marca de vídeo a 1 s y audio desde aproximadamente 0 s. La prueba compara el brillo con la reproducción nativa en Chromium y comprueba el audio exportado; no generaliza a otros contenedores o navegadores. Ejemplo de generación (FFmpeg con libvpx y libopus):

```sh
ffmpeg -y -itsoffset 1 -f lavfi -i "color=c=black:s=160x90:r=30:d=2,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='lt(t,0.25)'" -f lavfi -i "aevalsrc='if(gte(t,1)*lt(t,1.25),0.6*sin(2*PI*1000*t),0)':s=48000:d=3" -map 0:v -map 1:a -c:v libvpx -b:v 120k -c:a libopus -shortest -copyts -avoid_negative_ts disabled tests/fixtures/positive-offset.webm
```

- `vorbis-gap.webm`: VP9/Vorbis sintético de 4 s con tono de 440 Hz, un hueco de aproximadamente 1 s en las marcas de tiempo del audio y tono después del hueco. Se usa para comprobar el tratamiento de discontinuidades, recortes y desplazamientos sin concatenar los paquetes.

```sh
ffmpeg -y -f lavfi -i 'color=c=white:s=160x90:r=10:d=4' -f lavfi -i 'sine=frequency=440:sample_rate=44100:duration=4' -filter_complex "[1:a]aselect='not(between(t,1,2))'[a]" -map 0:v -map '[a]' -c:v libvpx-vp9 -deadline realtime -cpu-used 8 -c:a libvorbis tests/fixtures/vorbis-gap.webm
```

- `vorbis-stereo.webm`: VP9/Vorbis estéreo, con tono de 440 Hz en el canal izquierdo y 880 Hz en el derecho. Comprueba que la exportación no mezcle ni invierta los canales.

```sh
ffmpeg -y -f lavfi -i 'color=c=white:s=160x90:r=10:d=2' -f lavfi -i 'sine=frequency=440:sample_rate=44100:duration=2' -f lavfi -i 'sine=frequency=880:sample_rate=44100:duration=2' -filter_complex '[1:a][2:a]amerge=inputs=2[a]' -map 0:v -map '[a]' -c:v libvpx-vp9 -deadline realtime -cpu-used 8 -c:a libvorbis tests/fixtures/vorbis-stereo.webm
```

- `audio-660.{flac,aac,ogg,opus,m4a,weba,webm,mp4}`: tono mono sintético de 660 Hz, 48 kHz y 1 segundo. FLAC es sin pérdida; AAC usa ADTS o MP4; OGG contiene Vorbis y OPUS/WebM contienen Opus. `weba` y `webm` tienen los mismos bytes, y `mp4` contiene solo audio; sirven para comprobar la clasificación por pistas cuando el sistema etiqueta el contenedor como vídeo.

```sh
for spec in 'flac flac flac' 'aac aac adts' 'ogg libvorbis ogg' 'opus libopus opus' 'm4a aac mp4' 'weba libopus webm' 'mp4 aac mp4'; do
  set -- $spec
  ffmpeg -y -f lavfi -i 'sine=frequency=660:sample_rate=48000:duration=1' -c:a "$2" -b:a 64k -f "$3" "tests/fixtures/audio-660.$1"
done
cp tests/fixtures/audio-660.weba tests/fixtures/audio-660.webm
```

### Fotografía para segmentación experimental

`astronaut.png` se extrajo sin modificaciones del wheel oficial `scikit-image==0.25.2`, archivo `skimage/data/astronaut.png`. Su documentación identifica a la astronauta Eileen Collins y la describe como una fotografía de NASA en dominio público sin restricciones conocidas. No se utiliza para identificar a nadie; es una muestra puntual para comprobar el flujo de segmentación. SHA-256: `88431cd9653ccd539741b555fb0a46b61558b301d4110412b5bc28b5e3ea6cb5`.

- `proxy-silent.webm`: vídeo sintético silencioso de 960 × 540, 12 fps y 2 segundos, generado con el patrón `testsrc2` de FFmpeg. Sirve para comprobar una vista ligera temporal y la conservación del original.

```sh
ffmpeg -f lavfi -i 'testsrc2=size=960x540:rate=12:duration=2' -c:v libvpx -b:v 400k -an -y tests/fixtures/proxy-silent.webm
```

- `proxy-offset.webm`: el mismo patrón sintético sin audio, con el primer fotograma en 1 segundo, para verificar que el proxy no desplaza silenciosamente los tiempos.

```sh
ffmpeg -itsoffset 1 -f lavfi -i 'testsrc2=size=960x540:rate=12:duration=1' -c:v libvpx -b:v 400k -an -copyts -avoid_negative_ts disabled -y tests/fixtures/proxy-offset.webm
```

- `proxy-vfr.webm`: patrón sintético sin audio con intervalos de fotograma variables para comparar la búsqueda del proxy y el original en varios puntos.

```sh
ffmpeg -f lavfi -i 'testsrc2=size=960x540:rate=30:duration=3' -vf "select='not(mod(n,5))+between(n,15,28)'" -vsync vfr -c:v libvpx -b:v 400k -an -y tests/fixtures/proxy-vfr.webm
```

- `proxy-av.mp4`: vídeo H.264/AAC sintético 960×540/30 fps, 3 s, destello y tono mono de 1 kHz entre 1 y 1,2 s; se compara la sincronía de una vista ligera con audio y la exportación WAV del original. `proxy-av-stereo.mp4` es el mismo patrón con 440 Hz a la izquierda y 1 kHz a la derecha. Ambas muestras usan AAC con pre-roll; no representan todos los archivos ni perfiles.
- `proxy-multiaudio.mp4` duplica la pista de audio del primero y `proxy-delayed-audio.mp4` la desplaza 0,5 s. Se usan para comprobar rechazo explícito y conservación del original.

```sh
ffmpeg -y -f lavfi -i "color=c=black:s=960x540:r=30:d=3,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(t,1)*lt(t,1.2)'" -f lavfi -i "aevalsrc='if(gte(t,1)*lt(t,1.2),0.6*sin(2*PI*1000*t),0)':s=48000:d=3" -c:v libx264 -preset ultrafast -crf 26 -pix_fmt yuv420p -c:a aac -b:a 96k -shortest tests/fixtures/proxy-av.mp4
ffmpeg -y -f lavfi -i "color=c=black:s=960x540:r=30:d=3,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(t,1)*lt(t,1.2)'" -f lavfi -i "aevalsrc='if(gte(t,1)*lt(t,1.2),0.6*sin(2*PI*440*t),0)|if(gte(t,1)*lt(t,1.2),0.6*sin(2*PI*1000*t),0)':s=48000:d=3" -c:v libx264 -preset ultrafast -crf 26 -pix_fmt yuv420p -c:a aac -b:a 128k -shortest tests/fixtures/proxy-av-stereo.mp4
ffmpeg -y -i tests/fixtures/proxy-av.mp4 -map 0:v -map 0:a -map 0:a -c copy tests/fixtures/proxy-multiaudio.mp4
ffmpeg -y -i tests/fixtures/proxy-av.mp4 -itsoffset 0.5 -i tests/fixtures/proxy-av.mp4 -map 0:v -map 1:a -c copy tests/fixtures/proxy-delayed-audio.mp4
```

- `proxy-long.mp4`: 12 s sintéticos a 960×540 y 12 fps con dos eventos simultáneos (destello y tono mono) cerca de los segundos 3 y 9. `proxy-limit.webm` y `proxy-too-long.webm`: negro silencioso a 960×540 y 6 fps, de 20 y 20,5 s, para comprobar los límites anteriores. Son patrones simples, no representan material de producción.

```sh
ffmpeg -y -f lavfi -i "color=c=black:s=960x540:r=12:d=12,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='between(t,3,3.25)+between(t,9,9.25)'" -f lavfi -i "aevalsrc='if(between(t,3,3.25)+between(t,9,9.25),0.6*sin(2*PI*1000*t),0)':s=48000:d=12" -c:v libx264 -preset ultrafast -crf 26 -pix_fmt yuv420p -c:a aac -b:a 96k -shortest tests/fixtures/proxy-long.mp4
ffmpeg -y -f lavfi -i 'color=c=black:s=960x540:r=6:d=20' -c:v libvpx -b:v 100k -an tests/fixtures/proxy-limit.webm
ffmpeg -y -f lavfi -i 'color=c=black:s=960x540:r=6:d=20.5' -c:v libvpx -b:v 100k -an tests/fixtures/proxy-too-long.webm
```

- `proxy-gap.mp4`: vídeo sintético negro de 3 s y tono AAC con selección temporal que produce un paquete con duración declarada anómala (aproximadamente 533 ms). Se usa para comprobar el rechazo conservador por metadatos; algunos decodificadores pueden normalizar timestamps, por lo que esta muestra no demuestra la detección de todas las discontinuidades de audio.

```sh
ffmpeg -y -f lavfi -i 'color=c=black:s=960x540:r=12:d=3' -f lavfi -i 'sine=frequency=440:sample_rate=48000:duration=3' -af "aselect='not(between(t,1,1.5))'" -c:v libx264 -preset ultrafast -pix_fmt yuv420p -c:a aac -b:a 96k -shortest tests/fixtures/proxy-gap.mp4
```

- `proxy-minute.mp4`: 60 s H.264/AAC sintéticos, 960×540 a 6 fps, con destellos y tono mono en 10 y 50 s. `proxy-over-minute.webm`: 60,5 s de negro, comprueba el rechazo por duración. `proxy-over-frames.webm`: 20,1 s a 30 fps, comprueba el rechazo por superar 600 fotogramas.

```sh
ffmpeg -y -f lavfi -i "color=c=black:s=960x540:r=6:d=60,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='between(t,10,10.4)+between(t,50,50.4)'" -f lavfi -i "aevalsrc='if(between(t,10,10.4)+between(t,50,50.4),0.6*sin(2*PI*1000*t),0)':s=48000:d=60" -c:v libx264 -preset ultrafast -crf 28 -pix_fmt yuv420p -c:a aac -b:a 48k -shortest tests/fixtures/proxy-minute.mp4
ffmpeg -y -f lavfi -i 'color=c=black:s=960x540:r=6:d=60.5' -c:v libvpx -b:v 60k -an tests/fixtures/proxy-over-minute.webm
ffmpeg -y -f lavfi -i 'color=c=black:s=960x540:r=30:d=20.1' -c:v libvpx -b:v 60k -an tests/fixtures/proxy-over-frames.webm
```

- `scene-flash.webm`: vídeo VP8 sintético negro durante cuatro segundos con pantalla blanca entre los segundos 1 y 2. Comprueba sugerencias aproximadas por comparación de fotogramas; no valida detección de escenas reales.

```sh
ffmpeg -y -f lavfi -i "color=c=black:s=320x180:r=10:d=4,drawbox=x=0:y=0:w=iw:h=ih:color=white:t=fill:enable='gte(t,1)*lt(t,2)'" -an -c:v libvpx -deadline realtime -cpu-used 6 -b:v 100k tests/fixtures/scene-flash.webm
```
