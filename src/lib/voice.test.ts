import {afterEach,describe,expect,it,vi} from 'vitest';
import {transcribeVoice} from './voice';

function validWav(){const b=new ArrayBuffer(3244),v=new DataView(b),tag=(p:number,s:string)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,3200,true);return new Blob([b]);}
const model={size:59_707_625} as Blob;
class FakeWorker {
 static last:FakeWorker;
 onmessage:((event:{data:unknown})=>void)|null=null;onerror:(()=>void)|null=null;onmessageerror:(()=>void)|null=null;
 terminate=vi.fn();postMessage=vi.fn();
 constructor(){FakeWorker.last=this;}
 send(data:unknown){this.onmessage?.({data});}
}
async function start(controller=new AbortController(),onStatus=vi.fn()){
 FakeWorker.last=undefined as unknown as FakeWorker;const result=transcribeVoice(model,validWav(),controller.signal,onStatus);await vi.waitFor(()=>expect(FakeWorker.last?.postMessage).toHaveBeenCalled());return {result,worker:FakeWorker.last,controller,onStatus};
}
afterEach(()=>{vi.unstubAllGlobals();vi.useRealTimers();});
describe('worker de voz',()=>{
 it('limita entradas antes de crear un worker',async()=>{const w=vi.fn();vi.stubGlobal('Worker',w);await expect(transcribeVoice(new Blob(),validWav(),new AbortController().signal,()=>{})).rejects.toThrow('modelo');await expect(transcribeVoice(model,new Blob(),new AbortController().signal,()=>{})).rejects.toThrow('WAV');await expect(transcribeVoice(model,new Blob(['malo']),new AbortController().signal,()=>{})).rejects.toThrow('WAV');expect(w).not.toHaveBeenCalled();});
 it('transfiere muestras y libera el worker al terminar',async()=>{vi.stubGlobal('Worker',FakeWorker);const {result,worker,onStatus}=await start();expect(worker.postMessage.mock.calls[0][0].samples).toBeInstanceOf(Float32Array);expect(worker.postMessage.mock.calls[0][1]).toHaveLength(1);worker.send({status:'Cargando'});expect(onStatus).toHaveBeenCalledWith('Cargando');worker.send({text:'hola'});await expect(result).resolves.toBe('hola');expect(worker.terminate).toHaveBeenCalledOnce();worker.send({status:'tardío'});expect(onStatus).toHaveBeenCalledOnce();});
 it('cancelación termina el worker e ignora resultados posteriores',async()=>{vi.stubGlobal('Worker',FakeWorker);const {result,worker,controller}=await start();controller.abort();await expect(result).rejects.toMatchObject({name:'AbortError'});expect(worker.terminate).toHaveBeenCalledOnce();worker.send({text:'tarde'});expect(worker.terminate).toHaveBeenCalledOnce();});
 it.each([{error:'fallo'}, {text:'x'.repeat(2001)}, {}, null])('rechaza respuesta inválida o error %#',async(data)=>{vi.stubGlobal('Worker',FakeWorker);const {result,worker}=await start();worker.send(data);await expect(result).rejects.toThrow();expect(worker.terminate).toHaveBeenCalledOnce();});
 it('captura errores del worker',async()=>{vi.stubGlobal('Worker',FakeWorker);const {result,worker}=await start();worker.onerror?.();await expect(result).rejects.toThrow('motor local');expect(worker.terminate).toHaveBeenCalledOnce();});
 it('detiene el motor si expira el plazo',async()=>{vi.stubGlobal('Worker',FakeWorker);let expire:()=>void=()=>{};const real=setTimeout;const timer=vi.spyOn(globalThis,'setTimeout').mockImplementation(((fn:TimerHandler,ms?:number,...args:unknown[])=>{if(ms===180_000)expire=fn as ()=>void;return real(fn,ms,...args);}) as typeof setTimeout);const {result,worker}=await start();expire();await expect(result).rejects.toThrow('tardó demasiado');expect(worker.terminate).toHaveBeenCalledOnce();timer.mockRestore();});
});
