import {afterEach,describe,expect,it,vi} from 'vitest';
import {fingerprint} from './fingerprint';

afterEach(()=>{vi.restoreAllMocks();vi.useRealTimers();});
describe('lectura incremental de la huella',()=>{
 it.each(['rechaza','lanza'] as const)('no espera la cancelación y conserva el timeout si la limpieza %s',async mode=>{
  vi.useFakeTimers();let finish!:(value:ReadableStreamReadResult<Uint8Array>)=>void;const read=vi.fn(()=>new Promise<ReadableStreamReadResult<Uint8Array>>(resolve=>{finish=resolve;}));const cancel=vi.fn(()=>{if(mode==='lanza')throw new Error('cancelación bloqueada');return Promise.reject(new Error('cancelación fallida'));}),releaseLock=vi.fn();const blob=new Blob(['dato']);vi.spyOn(blob,'stream').mockReturnValue({getReader:()=>({read,cancel,releaseLock})} as unknown as ReturnType<Blob['stream']>);
  const result=fingerprint(blob),assertion=expect(result).rejects.toThrow('La lectura del archivo tardó demasiado');await vi.advanceTimersByTimeAsync(30_000);await assertion;expect(read).toHaveBeenCalledOnce();expect(cancel).toHaveBeenCalledOnce();expect(releaseLock).toHaveBeenCalledOnce();finish({done:false,value:new Uint8Array([1])});await Promise.resolve();expect(read).toHaveBeenCalledOnce();
 });
});
