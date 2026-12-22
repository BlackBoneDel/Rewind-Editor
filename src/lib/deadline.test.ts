import {afterEach,describe,expect,it,vi} from 'vitest';
import {withDeadline} from './deadline';
afterEach(()=>vi.useRealTimers());
describe('espera acotada del decodificador',()=>{
  it('devuelve el valor si la operación termina',async()=>{await expect(withDeadline(async()=>42,undefined,100,'Decodificar')).resolves.toBe(42);});
  it('propaga el error original',async()=>{const e=new Error('fallo');await expect(withDeadline(async()=>{throw e;},undefined,100,'Decodificar')).rejects.toBe(e);});
  it('avisa cuando se supera el plazo',async()=>{vi.useFakeTimers();const p=withDeadline(()=>new Promise(()=>{}),undefined,100,'Decodificar');const result=expect(p).rejects.toThrow('Decodificar tardó demasiado. Vuelve a intentarlo.');await vi.advanceTimersByTimeAsync(100);await result;});
  it('rechaza inmediatamente si ya se canceló',async()=>{const c=new AbortController();c.abort();const fn=vi.fn();await expect(withDeadline(fn,c.signal,100,'Decodificar')).rejects.toMatchObject({name:'AbortError'});expect(fn).not.toHaveBeenCalled();});
  it('rechaza si se cancela durante la espera',async()=>{const c=new AbortController(),p=withDeadline(()=>new Promise(()=>{}),c.signal,1000,'Decodificar');c.abort();await expect(p).rejects.toMatchObject({name:'AbortError'});});
  it('no inicia la operación si se cancela antes del siguiente microturno',async()=>{const c=new AbortController(),fn=vi.fn(async()=>1),p=withDeadline(fn,c.signal,1000,'Decodificar');c.abort();await expect(p).rejects.toMatchObject({name:'AbortError'});await Promise.resolve();expect(fn).not.toHaveBeenCalled();});
  it('libera temporizador y escucha tras completar',async()=>{vi.useFakeTimers();const c=new AbortController(),remove=vi.spyOn(c.signal,'removeEventListener');await withDeadline(async()=>5,c.signal,100,'Decodificar');expect(vi.getTimerCount()).toBe(0);expect(remove).toHaveBeenCalledWith('abort',expect.any(Function));});
  it('ignora una resolución tardía después de cancelar',async()=>{const c=new AbortController();let finish:(n:number)=>void=()=>{};const p=withDeadline(()=>new Promise<number>(r=>{finish=r;}),c.signal,1000,'Decodificar');await Promise.resolve();c.abort();await expect(p).rejects.toMatchObject({name:'AbortError'});finish(10);});
});
