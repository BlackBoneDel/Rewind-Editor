import {beforeEach,describe,expect,it,vi} from 'vitest';
const state=vi.hoisted(()=>({format:true,codec:'mp3',channels:1,rate:8000,duration:.975,first:-.025,canDecode:true,disposed:0,closed:0,blocks:[] as {timestamp:number;duration:number;buffer:AudioBuffer}[]}));
vi.mock('mediabunny',()=>{const MP3={};class Input {async getFormat(){return state.format?MP3:{};}async getPrimaryAudioTrack(){return {getCodec:async()=>state.codec,getNumberOfChannels:async()=>state.channels,getSampleRate:async()=>state.rate,computeDuration:async()=>state.duration,getFirstTimestamp:async()=>state.first,canDecode:async()=>state.canDecode};}dispose(){state.disposed++;}}class BlobSource {constructor(_blob:Blob){}}class AudioBufferSink {constructor(_track:unknown){}async *buffers(){try{for(const item of state.blocks)yield item;}finally{state.closed++;}}}return {MP3,Input,BlobSource,AudioBufferSink};});
import {analyzeMp3Waveform} from './analyze-mp3';
import {MAX_PREPARED_BYTES} from './prepared-audio';
function block(timestamp:number,length:number,rate=8000,channels=1){const data=Array.from({length:channels},()=>new Float32Array(length).fill(.5));return {timestamp,duration:length/rate,buffer:{length,numberOfChannels:channels,sampleRate:rate,getChannelData:(channel:number)=>data[channel]} as AudioBuffer};}
const run=()=>analyzeMp3Waveform(new Blob(['contenido'],{type:'audio/mpeg'}),new AbortController().signal);
beforeEach(()=>{Object.assign(state,{format:true,codec:'mp3',channels:1,rate:8000,duration:.975,first:-.025,canDecode:true,disposed:0,closed:0,blocks:[block(-.025,8000)]});});
describe('análisis acotado de MP3',()=>{
 it('acepta prerroll negativo continuo, calcula picos y libera recursos',async()=>{const result=await run();expect(result?.duration).toBe(.975);expect(result?.peaks.length).toBe(512);expect(Math.max(...result!.peaks)).toBe(128);expect(state.disposed).toBe(1);expect(state.closed).toBe(1);});
 it('rechaza contenido o códec distinto',async()=>{state.format=false;expect(await run()).toBeNull();state.format=true;state.codec='aac';expect(await run()).toBeNull();expect(state.disposed).toBe(2);});
 it('rechaza formatos sin capacidad de decodificación',async()=>{state.canDecode=false;expect(await run()).toBeNull();expect(state.disposed).toBe(1);});
 it('rechaza duración, frecuencia, canales o desplazamiento fuera del límite',async()=>{for(const [key,value] of [['duration',10.1],['rate',96000],['channels',3],['first',-.2]] as const){const prior=state[key];Object.assign(state,{[key]:value});expect(await run()).toBeNull();expect(state.closed).toBe(0);Object.assign(state,{[key]:prior});}});
 it('rechaza muestras estimadas que superan el límite de memoria',async()=>{Object.assign(state,{duration:10,first:0,rate:48000,channels:2});expect(await run()).toBeNull();expect(state.closed).toBe(0);});
 it('rechaza bloques discontinuos y cierra el iterador',async()=>{state.duration=1;state.blocks=[block(-.025,4000),block(.5,4000)];expect(await run()).toBeNull();expect(state.closed).toBe(1);expect(state.disposed).toBe(1);});
 it('rechaza configuración o duración de bloque inconsistente',async()=>{state.blocks=[block(-.025,8000,8000,2)];expect(await run()).toBeNull();state.duration=.475;state.blocks=[{...block(-.025,8000),duration:.5}];expect(await run()).toBeNull();});
 it('rechaza frecuencia de muestras distinta a la del medio',async()=>{state.duration=.975;state.blocks=[{...block(-.025,8000,16000),duration:1}];expect(await run()).toBeNull();});
 it('rechaza duración final incoherente y una pista vacía',async()=>{state.duration=.5;expect(await run()).toBeNull();state.duration=.975;state.blocks=[];expect(await run()).toBeNull();});
 it('rechaza blobs vacíos o mayores a 2 MiB antes de abrir el contenedor',async()=>{for(const blob of [new Blob([]),new Blob([new Uint8Array(MAX_PREPARED_BYTES+1)])])expect(await analyzeMp3Waveform(blob,new AbortController().signal)).toBeNull();expect(state.disposed).toBe(0);});
 it('termina de inmediato si ya fue cancelado',async()=>{const abort=new AbortController();abort.abort();expect(await analyzeMp3Waveform(new Blob(['a']),abort.signal)).toBeNull();expect(state.disposed).toBe(0);});
});
