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

describe('MIME ausente o genérico',()=>{
 it('normaliza extensiones conocidas sin alterar bytes ni nombre',async()=>{const {normalizeMediaFile}=await import('./media');const original=new File(['abc'],'VIDEO.MP4',{type:'application/octet-stream',lastModified:123});const result=normalizeMediaFile(original);expect(result).toMatchObject({name:'VIDEO.MP4',type:'video/mp4',lastModified:123,size:3});expect(await result.text()).toBe('abc');});
 it('no cambia tipos específicos ni adivina extensiones desconocidas',async()=>{const {normalizeMediaFile}=await import('./media');const a=new File(['x'],'a.mp4',{type:'audio/wav'}),b=new File(['x'],'archivo.xyz');expect(normalizeMediaFile(a)).toBe(a);expect(normalizeMediaFile(b)).toBe(b);});
});

describe('formatos y contenedores de audio',()=>{
 it.each([
  ['voz.OGA','application/octet-stream','audio/ogg'],['voz.ogg','application/ogg','audio/ogg'],['voz.weba','','audio/webm'],['voz.m4b','','audio/mp4'],['voz.wave','','audio/wav'],['voz.FLAC','','audio/flac'],['voz.opus','','audio/ogg'],
 ])('reconoce %s con MIME %s',async(name,mime,expected)=>{const {normalizeMediaFile}=await import('./media');const file=new File(['datos'],name,{type:mime,lastModified:5});const normalized=normalizeMediaFile(file);expect(normalized.type).toBe(expected);expect(normalized.lastModified).toBe(5);expect(await normalized.text()).toBe('datos');});
 it('clasifica MP4 con solo audio por sus pistas y libera el elemento',async()=>{
  const {readFile}=await import('node:fs/promises');const media=new FakeMedia();media.videoWidth=0;media.videoHeight=0;vi.stubGlobal('document',{createElement:vi.fn(()=>media)});vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:test');const revoke=vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
  const bytes=await readFile('tests/fixtures/audio-660.mp4');const asset=await inspectFile(new File([bytes],'audio.mp4',{type:'video/mp4'}));expect(asset).toMatchObject({kind:'audio',duration:2,mime:'video/mp4'});expect(asset.width).toBeUndefined();expect(asset.height).toBeUndefined();expect(media.load).toHaveBeenCalledOnce();expect(revoke).toHaveBeenCalledOnce();
 });
 it('no convierte un vídeo sin dimensiones en audio',async()=>{
  const {readFile}=await import('node:fs/promises');const media=new FakeMedia();media.videoWidth=0;media.videoHeight=0;vi.stubGlobal('document',{createElement:vi.fn(()=>media)});vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:test');const revoke=vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
  const bytes=await readFile('tests/fixtures/h264-aac.mp4');await expect(inspectFile(new File([bytes],'video.mp4',{type:'video/mp4'}))).rejects.toThrow('No se pudieron determinar las dimensiones');expect(media.load).toHaveBeenCalledOnce();expect(revoke).toHaveBeenCalledOnce();
 });
});
