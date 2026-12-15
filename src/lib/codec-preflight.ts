/**
 * Algunos motores inicializan el subsistema de códecs tras la primera consulta
 * de audio; consultar vídeo antes puede cerrar la página. No exige soporte Opus
 * para proyectos silenciosos y no espera indefinidamente si la consulta se atasca.
 */
export async function prepareCodecSubsystem(timeoutMs=2000): Promise<void> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioEncoder.isConfigSupported !== 'function') return;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000}).then(()=>undefined,()=>undefined),
      new Promise<void>(resolve=>{timer=setTimeout(resolve,timeoutMs);}),
    ]);
  } catch { /* La consulta de audio no es obligatoria para exportar sin sonido. */ }
  finally { if(timer!==undefined)clearTimeout(timer); }
}
