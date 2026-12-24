import {describe,expect,it} from 'vitest';
import {readVoiceWav} from './voice-audio';

function wav(samples=1600){const b=new ArrayBuffer(44+samples*2),v=new DataView(b),tag=(p:number,s:string)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));tag(0,'RIFF');v.setUint32(4,b.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,samples*2,true);return b;}
describe('entrada WAV acotada para voz',()=>{
 it('convierte muestras PCM sin modificar los bytes',()=>{const b=wav(),v=new DataView(b);v.setInt16(44,-32768,true);v.setInt16(46,32767,true);const samples=readVoiceWav(b);expect(samples).toHaveLength(1600);expect(samples[0]).toBe(-1);expect(samples[1]).toBeCloseTo(32767/32768);});
 it.each([0,1599,240001])('rechaza %s muestras fuera del intervalo',n=>expect(()=>readVoiceWav(wav(n))).toThrow('WAV PCM'));
 it('acepta el máximo de 15 segundos',()=>expect(readVoiceWav(wav(240000))).toHaveLength(240000));
 it.each([[20,3,2],[22,2,2],[24,44100,4],[28,1,4],[32,4,2],[34,8,2]])('rechaza metadatos incompatibles en %i',(at,value,size)=>{const b=wav(),v=new DataView(b);size===2?v.setUint16(at,value,true):v.setUint32(at,value,true);expect(()=>readVoiceWav(b)).toThrow('WAV PCM');});
 it('rechaza archivos truncados y tamaños falsos',()=>{const b=wav();new DataView(b).setUint32(40,0xffffffff,true);expect(()=>readVoiceWav(b)).toThrow('WAV PCM');expect(()=>readVoiceWav(new ArrayBuffer(43))).toThrow('WAV PCM');});
 it('permite chunks adicionales válidos y alineados',()=>{const original=wav(),b=new ArrayBuffer(original.byteLength+12),v=new DataView(b);new Uint8Array(b).set(new Uint8Array(original).subarray(0,36));['J','U','N','K'].forEach((c,i)=>v.setUint8(36+i,c.charCodeAt(0)));v.setUint32(40,3,true);new Uint8Array(b).set(new Uint8Array(original).subarray(36),48);v.setUint32(4,b.byteLength-8,true);expect(readVoiceWav(b)).toHaveLength(1600);});
});
