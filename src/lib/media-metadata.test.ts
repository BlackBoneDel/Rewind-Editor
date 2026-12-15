import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadMediaMetadata } from './media-metadata';

class Media extends EventTarget {
  value = '';
  onSet?: () => void;
  set src(value: string) { this.value = value; this.onSet?.(); }
}
const asElement = (media: Media) => media as unknown as HTMLMediaElement;
afterEach(() => vi.useRealTimers());

describe('lectura acotada de metadatos', () => {
  it('asigna la URL y resuelve al recibir metadatos', async () => {
    const media = new Media(), result = loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm');
    expect(media.value).toBe('blob:example'); media.dispatchEvent(new Event('loadedmetadata')); await expect(result).resolves.toBeUndefined();
  });
  it('recibe eventos emitidos sincrónicamente al asignar la URL', async () => {
    const media = new Media(); media.onSet = () => media.dispatchEvent(new Event('loadedmetadata'));
    await expect(loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm')).resolves.toBeUndefined();
  });
  it('rechaza errores de carga con el nombre del archivo', async () => {
    const media = new Media(), result = loadMediaMetadata(asElement(media), 'blob:example', 'mal.webm');
    media.dispatchEvent(new Event('error')); await expect(result).rejects.toThrow('El navegador no puede abrir mal.webm');
  });
  it('limita la espera si no ocurre ningún evento', async () => {
    vi.useFakeTimers(); const media = new Media(), result = loadMediaMetadata(asElement(media), 'blob:example', 'bloqueado.webm', 100);
    const assertion = expect(result).rejects.toThrow('La lectura de bloqueado.webm tardó demasiado');
    await vi.advanceTimersByTimeAsync(99); expect(vi.getTimerCount()).toBe(1);
    await vi.advanceTimersByTimeAsync(1); await assertion; expect(vi.getTimerCount()).toBe(0);
  });
  it.each(['loadedmetadata', 'error'])('retira escuchas y temporizador tras %s', async event => {
    vi.useFakeTimers(); const media = new Media(), remove = vi.spyOn(media, 'removeEventListener');
    const result = loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm');
    media.dispatchEvent(new Event(event)); await result.catch(() => {});
    expect(vi.getTimerCount()).toBe(0);
    expect(remove).toHaveBeenCalledWith('loadedmetadata', expect.any(Function));
    expect(remove).toHaveBeenCalledWith('error', expect.any(Function));
  });
  it('retira escuchas al vencer el plazo', async () => {
    vi.useFakeTimers(); const media = new Media(), remove = vi.spyOn(media, 'removeEventListener');
    const result = loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm', 10); const assertion = expect(result).rejects.toThrow('tardó demasiado');
    await vi.advanceTimersByTimeAsync(10); await assertion;
    expect(remove).toHaveBeenCalledTimes(2);
  });
  it('ignora eventos tardíos después de un error', async () => {
    const media = new Media(), result = loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm');
    media.dispatchEvent(new Event('error')); media.dispatchEvent(new Event('loadedmetadata')); await expect(result).rejects.toThrow('no puede abrir');
  });
  it('rechaza y limpia si asignar la URL lanza un error', async () => {
    vi.useFakeTimers(); const media = new Media(), problem = new Error('setter'); media.onSet = () => { throw problem; };
    const remove = vi.spyOn(media, 'removeEventListener');
    await expect(loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm')).rejects.toBe(problem);
    expect(vi.getTimerCount()).toBe(0); expect(remove).toHaveBeenCalledTimes(2);
  });
  it('conserva incluso un rechazo con valor undefined del setter', async () => {
    const media = new Media(); media.onSet = () => { throw undefined; };
    await expect(loadMediaMetadata(asElement(media), 'blob:example', 'clip.webm')).rejects.toBeUndefined();
  });
});
