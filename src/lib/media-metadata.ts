/** Espera metadatos y duración finita sin dejar una importación bloqueada. */
export function loadMediaMetadata(element: HTMLMediaElement, url: string, name: string, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false, hasMetadata = false;
    const finish = (complete: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      element.removeEventListener('loadedmetadata', loaded);
      element.removeEventListener('durationchange', changed);
      element.removeEventListener('error', failed);
      complete();
    };
    const changed = () => {
      if (hasMetadata && Number.isFinite(element.duration) && element.duration > 0) finish(resolve);
    };
    const loaded = () => { hasMetadata = true; changed(); };
    const failed = () => finish(() => reject(new Error(`El navegador no puede abrir ${name}`)));
    const timer = setTimeout(() => finish(() => reject(new Error(hasMetadata
      ? `No se pudo determinar la duración de ${name} dentro del plazo.`
      : `La lectura de ${name} tardó demasiado. Este navegador puede no admitir el formato.`))), timeoutMs);
    element.addEventListener('loadedmetadata', loaded);
    element.addEventListener('durationchange', changed);
    element.addEventListener('error', failed);
    try { element.src = url; } catch (error) { finish(() => reject(error)); }
  });
}
