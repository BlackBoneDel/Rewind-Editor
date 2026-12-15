/** Espera metadatos sin dejar una importación bloqueada si el navegador no responde. */
export function loadMediaMetadata(element: HTMLMediaElement, url: string, name: string, timeoutMs = 15000): Promise<void> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (complete: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      element.removeEventListener('loadedmetadata', loaded);
      element.removeEventListener('error', failed);
      complete();
    };
    const loaded = () => finish(resolve);
    const failed = () => finish(() => reject(new Error(`El navegador no puede abrir ${name}`)));
    const timer = setTimeout(() => finish(() => reject(new Error(`La lectura de ${name} tardó demasiado. Este navegador puede no admitir el formato.`))), timeoutMs);
    element.addEventListener('loadedmetadata', loaded);
    element.addEventListener('error', failed);
    try { element.src = url; } catch (error) { finish(() => reject(error)); }
  });
}
