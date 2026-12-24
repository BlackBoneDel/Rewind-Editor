import {afterEach,describe,expect,it,vi} from 'vitest';
import {capturedAudioToWav,captureVoice} from './voice-capture';
import {readVoiceWav} from './voice-audio';

function audio(channels:Float32Array<ArrayBuffer>[],rate=48000){return {numberOfChannels:channels.length,length:channels[0]?.length??0,sampleRate:rate,getChannelData:(i:number)=>channels[i]};}
const pcm=()=>audio([new Float32Array(4800).fill(.5)]);
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks();});
describe('conversión de la grabación',()=>{
 it('genera WAV PCM mono y mezcla canales',async()=>{const b=capturedAudioToWav(audio([new Float32Array(4800).fill(1),new Float32Array(4800).fill(-.5)]));expect(b.type).toBe('audio/wav');const samples=readVoiceWav(await b.arrayBuffer());expect(samples).toHaveLength(1600);expect(samples[0]).toBeCloseTo(.25,4);});
 it('limita a 15 segundos y acepta frecuencias habituales',async()=>{for(const rate of [8000,16000,44100,48000,96000]){const b=capturedAudioToWav(audio([new Float32Array(rate*15.5)],rate));expect(readVoiceWav(await b.arrayBuffer())).toHaveLength(240000);}});
 it.each([0,3])('rechaza %i canales',n=>{const channels=Array.from({length:n},()=>new Float32Array(4800));expect(()=>capturedAudioToWav(audio(channels))).toThrow();});
 it('rechaza formatos inválidos, demasiado cortos o extensos',()=>{for(const x of [audio([new Float32Array(10)]),audio([new Float32Array(48000*17)]),audio([new Float32Array(10000)],7000),{...pcm(),length:10000}])expect(()=>capturedAudioToWav(x)).toThrow();});
 it('rechaza muestras no finitas y limita valores extremos',async()=>{const a=new Float32Array(4800).fill(2);a[0]=NaN;expect(()=>capturedAudioToWav(audio([a]))).toThrow('inválidas');a[0]=2;expect(readVoiceWav(await capturedAudioToWav(audio([a])).arrayBuffer())[0]).toBeCloseTo(32767/32768);});
});

class Recorder {
 static instance:Recorder;state:RecordingState='inactive';mimeType='audio/webm';ondataavailable:((e:{data:Blob})=>void)|null=null;onerror:(()=>void)|null=null;onstop:(()=>void)|null=null;start=vi.fn(()=>{this.state='recording';});
 stop=vi.fn(()=>{this.state='inactive';queueMicrotask(()=>this.onstop?.());});
 constructor(){Recorder.instance=this;}
 emit(blob:Blob){this.ondataavailable?.({data:blob});}
}
function environment(getUserMedia:()=>Promise<MediaStream>){
 vi.stubGlobal('navigator',{mediaDevices:{getUserMedia}});vi.stubGlobal('MediaRecorder',Recorder);const close=vi.fn().mockResolvedValue(undefined);vi.stubGlobal('AudioContext',class{decodeAudioData=vi.fn().mockResolvedValue(pcm());close=close;});return close;
}
function stream(){const track={stop:vi.fn()};return {track,media:{getTracks:()=>[track]} as unknown as MediaStream};}
describe('captura de micrófono',()=>{
 it('solo pide audio y al detener libera pistas antes de decodificar',async()=>{const s=stream(),get=vi.fn().mockResolvedValue(s.media),close=environment(get),ready=vi.fn();const result=captureVoice(new AbortController().signal,ready);await vi.waitFor(()=>expect(ready).toHaveBeenCalled());expect(get).toHaveBeenCalledWith({audio:true,video:false});Recorder.instance.emit(new Blob(['audio']));ready.mock.calls[0][0]();expect(s.track.stop).toHaveBeenCalled();const b=await result;expect(readVoiceWav(await b.arrayBuffer())).toHaveLength(1600);expect(close).toHaveBeenCalledOnce();});
 it('cancela, detiene pistas e ignora eventos tardíos',async()=>{const s=stream();environment(()=>Promise.resolve(s.media));const controller=new AbortController(),ready=vi.fn();const result=captureVoice(controller.signal,ready);await vi.waitFor(()=>expect(ready).toHaveBeenCalled());controller.abort();await expect(result).rejects.toMatchObject({name:'AbortError'});expect(s.track.stop).toHaveBeenCalled();expect(Recorder.instance.stop).toHaveBeenCalledOnce();Recorder.instance.emit(new Blob(['tarde']));});
 it('libera un permiso concedido después de cancelar',async()=>{const s=stream();let grant!:(value:MediaStream)=>void;environment(()=>new Promise(resolve=>{grant=resolve;}));const controller=new AbortController(),result=captureVoice(controller.signal,()=>{});controller.abort();await expect(result).rejects.toMatchObject({name:'AbortError'});grant(s.media);await vi.waitFor(()=>expect(s.track.stop).toHaveBeenCalledOnce());});
 it('rechaza la grabación excesiva y libera el micrófono',async()=>{const s=stream();environment(()=>Promise.resolve(s.media));const ready=vi.fn(),result=captureVoice(new AbortController().signal,ready);await vi.waitFor(()=>expect(ready).toHaveBeenCalled());Recorder.instance.emit(new Blob([new Uint8Array(4*1024*1024+1)]));await expect(result).rejects.toThrow('límite de memoria');expect(s.track.stop).toHaveBeenCalled();});
 it('detiene automáticamente tras 15 segundos',async()=>{const s=stream();environment(()=>Promise.resolve(s.media));let expire:()=>void=()=>{};const real=setTimeout;const timer=vi.spyOn(globalThis,'setTimeout').mockImplementation(((fn:TimerHandler,ms?:number,...args:unknown[])=>{if(ms===15000)expire=fn as ()=>void;return real(fn,ms,...args);}) as typeof setTimeout);const ready=vi.fn(),result=captureVoice(new AbortController().signal,ready);await vi.waitFor(()=>expect(ready).toHaveBeenCalled());Recorder.instance.emit(new Blob(['audio']));expire();await result;expect(Recorder.instance.stop).toHaveBeenCalledOnce();expect(s.track.stop).toHaveBeenCalled();timer.mockRestore();});
 it('informa si se deniega el permiso',async()=>{environment(()=>Promise.reject(new DOMException('Permiso denegado','NotAllowedError')));await expect(captureVoice(new AbortController().signal,()=>{})).rejects.toThrow('Permiso de micrófono denegado');});
});

describe('errores y plazos de captura',()=>{
 it('detiene una concesión de permiso después del plazo',async()=>{const s=stream();let grant!:(s:MediaStream)=>void,expire:()=>void=()=>{};environment(()=>new Promise(resolve=>{grant=resolve;}));const real=setTimeout;const timer=vi.spyOn(globalThis,'setTimeout').mockImplementation(((fn:TimerHandler,ms?:number,...args:unknown[])=>{if(ms===30000)expire=fn as ()=>void;return real(fn,ms,...args);}) as typeof setTimeout);const result=captureVoice(new AbortController().signal,()=>{});expire();await expect(result).rejects.toThrow('permiso de micrófono');grant(s.media);await vi.waitFor(()=>expect(s.track.stop).toHaveBeenCalled());timer.mockRestore();});
 it('rechaza una grabación vacía y apaga las pistas',async()=>{const s=stream();environment(()=>Promise.resolve(s.media));const ready=vi.fn();const result=captureVoice(new AbortController().signal,ready);await vi.waitFor(()=>expect(ready).toHaveBeenCalled());ready.mock.calls[0][0]();await expect(result).rejects.toThrow('está vacía');expect(s.track.stop).toHaveBeenCalled();});
 it('informa del error de la grabadora y libera las pistas',async()=>{const s=stream();environment(()=>Promise.resolve(s.media));const ready=vi.fn();const result=captureVoice(new AbortController().signal,ready);await vi.waitFor(()=>expect(ready).toHaveBeenCalled());Recorder.instance.onerror?.();await expect(result).rejects.toThrow('Falló la grabadora');expect(s.track.stop).toHaveBeenCalled();});
});
