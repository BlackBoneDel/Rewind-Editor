import {afterEach,describe,expect,it,vi} from 'vitest';
import {createImageProxy} from './image-proxy';

class FakeWorker {
 static latest:FakeWorker;
 onmessage:((event:MessageEvent)=>void)|null=null;onmessageerror:(()=>void)|null=null;onerror:(()=>void)|null=null;
 terminated=false;posted:unknown;
 constructor(){FakeWorker.latest=this;}
 postMessage(value:unknown){this.posted=value;}
 terminate(){this.terminated=true;}
 send(data:unknown){this.onmessage?.({data} as MessageEvent);}
}
const png=()=>new Blob(['resultado'],{type:'image/png'});
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe('worker de vista ligera',()=>{
 it('entrega un PNG válido y termina el worker',async()=>{vi.stubGlobal('Worker',FakeWorker);const source=png(),p=createImageProxy(source,new AbortController().signal);expect(FakeWorker.latest.posted).toBe(source);const result=png();FakeWorker.latest.send({blob:result,width:1024,height:512});expect(await p).toBe(result);expect(FakeWorker.latest.terminated).toBe(true);});
 it('cancela y descarta un resultado posterior',async()=>{vi.stubGlobal('Worker',FakeWorker);const c=new AbortController(),p=createImageProxy(png(),c.signal);c.abort();await expect(p).rejects.toMatchObject({name:'AbortError'});expect(FakeWorker.latest.terminated).toBe(true);FakeWorker.latest.send({blob:png(),width:2,height:2});});
 it('no crea un worker si ya se canceló',async()=>{const factory=vi.fn();vi.stubGlobal('Worker',factory);const c=new AbortController();c.abort();await expect(createImageProxy(png(),c.signal)).rejects.toMatchObject({name:'AbortError'});expect(factory).not.toHaveBeenCalled();});
 it('limita una tarea que no responde',async()=>{vi.useFakeTimers();vi.stubGlobal('Worker',FakeWorker);const p=createImageProxy(png(),new AbortController().signal,100),assertion=expect(p).rejects.toThrow('tardó demasiado');await vi.advanceTimersByTimeAsync(100);await assertion;expect(FakeWorker.latest.terminated).toBe(true);});
 it.each([{blob:png(),width:1025,height:1},{blob:png(),width:0,height:1},{blob:new Blob(['x'],{type:'image/jpeg'}),width:10,height:10},{blob:png(),width:1.5,height:10},{width:1,height:1}])('rechaza resultados inválidos %j',async(result)=>{vi.stubGlobal('Worker',FakeWorker);const p=createImageProxy(png(),new AbortController().signal);FakeWorker.latest.send(result);await expect(p).rejects.toThrow('no es válida');expect(FakeWorker.latest.terminated).toBe(true);});
 it('propaga un error explícito y libera el worker',async()=>{vi.stubGlobal('Worker',FakeWorker);const p=createImageProxy(png(),new AbortController().signal);FakeWorker.latest.send({error:'imagen no válida'});await expect(p).rejects.toThrow('imagen no válida');expect(FakeWorker.latest.terminated).toBe(true);});
 it('informa si no puede crear o enviar datos al worker',async()=>{vi.stubGlobal('Worker',class {constructor(){throw new Error('no permitido');}});await expect(createImageProxy(png(),new AbortController().signal)).rejects.toThrow('no permite iniciar');vi.stubGlobal('Worker',class extends FakeWorker {postMessage(){throw new Error('no se pudo clonar');}});await expect(createImageProxy(png(),new AbortController().signal)).rejects.toThrow('No se pudo enviar');expect(FakeWorker.latest.terminated).toBe(true);});
 it('maneja el error del worker y de sus mensajes',async()=>{vi.stubGlobal('Worker',FakeWorker);let p=createImageProxy(png(),new AbortController().signal);FakeWorker.latest.onerror?.();await expect(p).rejects.toThrow('No se pudo crear');p=createImageProxy(png(),new AbortController().signal);FakeWorker.latest.onmessageerror?.();await expect(p).rejects.toThrow('No se pudo leer');});
});
