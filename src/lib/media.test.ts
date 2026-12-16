import { afterEach, describe, expect, it, vi } from 'vitest';
import { inspectFile } from './media';

class FakeMedia extends EventTarget {
  preload = '';
  duration = 2;
  videoWidth = 640;
  videoHeight = 360;
  event = 'loadedmetadata';
  set src(_url: string) { this.dispatchEvent(new Event(this.event)); }
  removeAttribute = vi.fn();
  load = vi.fn();
}
afterEach(() => vi.restoreAllMocks());
afterEach(() => vi.unstubAllGlobals());

describe('inspección de medios', () => {
  it.each(['loadedmetadata', 'error'])('libera el elemento y la URL tras %s', async event => {
    const media = new FakeMedia(); media.event = event;
    vi.stubGlobal('document', { createElement: vi.fn(() => media) });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const result = inspectFile(new File(['contenido'], 'prueba.webm', { type: 'video/webm' }));
    if (event === 'error') await expect(result).rejects.toThrow('El navegador no puede abrir prueba.webm');
    else await expect(result).resolves.toMatchObject({ kind: 'video', duration: 2, width: 640, height: 360, size: 9 });
    expect(media.removeAttribute).toHaveBeenCalledWith('src');
    expect(media.load).toHaveBeenCalledOnce();
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  });
  it('revoca la URL incluso si no se puede crear el elemento', async () => {
    vi.stubGlobal('document', { createElement: () => { throw new Error('sin elemento'); } });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:test');
    const revoke = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    await expect(inspectFile(new File(['x'], 'prueba.webm', { type: 'video/webm' }))).rejects.toThrow('sin elemento');
    expect(revoke).toHaveBeenCalledExactlyOnceWith('blob:test');
  });
});
