import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

/** Se usa únicamente en CI WebKit para evitar decodeAudioData con duración incorrecta. */
export function decodeIndependentAudio(path:string): {samples:Float32Array;rate:number} {
  const executable=resolve('node_modules/@ffmpeg-installer/linux-x64/ffmpeg');
  if (!existsSync(executable)) throw new Error('Falta FFmpeg para comprobar independientemente el audio exportado.');
  const result=spawnSync(executable,['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','pipe:1'],{maxBuffer:64*1024*1024});
  if(result.status!==0 || !result.stdout)throw new Error(result.error?.message ?? result.stderr?.toString() ?? 'Falló la decodificación independiente.');
  const samples=new Float32Array(result.stdout.length/4);for(let i=0;i<samples.length;i++)samples[i]=result.stdout.readFloatLE(i*4);
  return {samples,rate:48000};
}
export function decodeIndependentStereo(path:string): {channels:[Float32Array,Float32Array];rate:number} {
  const executable=resolve('node_modules/@ffmpeg-installer/linux-x64/ffmpeg');
  if (!existsSync(executable)) throw new Error('Falta FFmpeg para comprobar el audio estéreo.');
  const result=spawnSync(executable,['-v','error','-i',path,'-map','0:a:0','-ac','2','-ar','48000','-f','f32le','pipe:1'],{maxBuffer:64*1024*1024});
  if(result.status!==0 || !result.stdout || result.stdout.length%8!==0)throw new Error(result.error?.message ?? result.stderr?.toString() ?? 'Falló la decodificación de audio estéreo.');
  const channels:[Float32Array,Float32Array]=[new Float32Array(result.stdout.length/8),new Float32Array(result.stdout.length/8)];
  for(let i=0;i<channels[0].length;i++){channels[0][i]=result.stdout.readFloatLE(i*8);channels[1][i]=result.stdout.readFloatLE(i*8+4);}
  return {channels,rate:48000};
}
export function firstAudible(samples:Float32Array,rate:number):number|null {
  const size=Math.round(rate*.005);for(let pos=0;pos+size<=samples.length;pos+=size){let power=0;for(let i=pos;i<pos+size;i++)power+=samples[i]*samples[i];if(Math.sqrt(power/size)>.15)return pos/rate;}return null;
}
export function tone(samples:Float32Array,rate:number,hz:number,from=.2,to=.8):number {
  let sin=0,cos=0;const start=Math.floor(rate*from),end=Math.min(samples.length,Math.floor(rate*to));for(let i=start;i<end;i++){const phase=2*Math.PI*hz*i/rate;sin+=samples[i]*Math.sin(phase);cos+=samples[i]*Math.cos(phase);}return 2*Math.hypot(sin,cos)/(end-start);
}
/** Mide fotogramas decodificados fuera del navegador para detectar el destello. */
export function firstBrightFrame(path:string,fps:number,expected:number):number|null {
  const executable=resolve('node_modules/@ffmpeg-installer/linux-x64/ffmpeg');
  if (!existsSync(executable)) throw new Error('Falta FFmpeg para comprobar independientemente el vídeo exportado.');
  const result=spawnSync(executable,['-v','error','-i',path,'-map','0:v:0','-vf','scale=16:9,format=gray','-vsync','0','-f','rawvideo','pipe:1'],{maxBuffer:64*1024*1024});
  if(result.status!==0 || !result.stdout)throw new Error(result.error?.message ?? result.stderr?.toString() ?? 'Falló la decodificación independiente de vídeo.');
  const frameSize=16*9,begin=Math.max(0,Math.floor((expected-.2)*fps)),end=Math.min(Math.floor(result.stdout.length/frameSize),Math.ceil((expected+.3)*fps));
  for(let frame=begin;frame<end;frame++){let sum=0;for(let i=0;i<frameSize;i++)sum+=result.stdout[frame*frameSize+i];if(sum/frameSize>180)return frame/fps;}
  return null;
}
export function independentBrightness(path:string,time:number):number {
  const executable=resolve('node_modules/@ffmpeg-installer/linux-x64/ffmpeg');
  if(!existsSync(executable))throw new Error('Falta FFmpeg para comprobar el vídeo exportado.');
  const result=spawnSync(executable,['-v','error','-ss',String(time),'-i',path,'-map','0:v:0','-frames:v','1','-vf','scale=32:18,format=gray','-f','rawvideo','pipe:1'],{maxBuffer:1024*1024});
  if(result.status!==0 || !result.stdout || result.stdout.length!==32*18)throw new Error(result.error?.message ?? result.stderr?.toString() ?? 'No se obtuvo el fotograma de vídeo.');
  let sum=0;for(const value of result.stdout)sum+=value;return sum/result.stdout.length;
}
