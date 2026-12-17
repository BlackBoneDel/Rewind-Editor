import type {PreparedBlock} from './prepared-audio';
/** 512 máximos absolutos por archivo; no representan volumen del clip ni loudness. */
export interface Waveform {readonly duration:number;readonly peaks:Uint8Array}
export const WAVEFORM_BINS=512;
/** Opera solo sobre PCM ya preparado y validado, sin abrir otro decodificador. */
export async function buildWaveform(blocks:readonly PreparedBlock[],duration:number,signal:AbortSignal):Promise<Waveform|null>{
 if(signal.aborted||!Number.isFinite(duration)||duration<=0||!blocks.length)return null;
 const peaks=new Uint8Array(WAVEFORM_BINS);
 for(let b=0;b<blocks.length;b++){
  if(signal.aborted)return null;
  const {buffer,timestamp}=blocks[b],rate=buffer.sampleRate,channels=buffer.numberOfChannels;
  if(!Number.isFinite(timestamp)||!Number.isFinite(rate)||rate<=0||!Number.isInteger(channels)||channels<1||channels>2)return null;
  const data=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
  for(let i=0;i<buffer.length;i++){
   const bin=Math.floor((timestamp+i/rate)/duration*WAVEFORM_BINS);if(bin<0||bin>=WAVEFORM_BINS)continue;
   let max=0;for(const channel of data){const value=channel[i];if(Number.isFinite(value))max=Math.max(max,Math.abs(value));}
   const level=Math.min(255,Math.ceil(max*255));if(level>peaks[bin])peaks[bin]=level;
   // Un decodificador puede entregar un único bloque grande: también hay que ceder dentro de él.
   if(((i+1)&65535)===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted)return null;}
  }
  if((b+1)%8===0)await new Promise<void>(resolve=>setTimeout(resolve,0));
 }
 return signal.aborted?null:{duration,peaks};
}
/** Proyecta solo el fragmento de fuente dentro del recorte en un SVG de 512 × 100. */
export function waveformPath(waveform:Waveform,offset:number,duration:number):string {
 if(!Number.isFinite(offset)||offset<0||!Number.isFinite(duration)||duration<=0||!Number.isFinite(waveform.duration)||waveform.duration<=0||!waveform.peaks.length)return '';
 const end=offset+duration;if(!Number.isFinite(end)||end<=offset)return '';
 const binDuration=waveform.duration/waveform.peaks.length,first=Math.max(0,Math.floor(offset/binDuration)),last=Math.min(waveform.peaks.length,Math.ceil(end/binDuration));
 const segments:string[]=[];for(let i=first;i<last;i++){
  const a=Math.max(offset,i*binDuration),b=Math.min(end,(i+1)*binDuration);if(!(b>a))continue;
  const x=((a+b)/2-offset)/duration*512,peak=waveform.peaks[i]/255*43;
  if(!Number.isFinite(x)||!Number.isFinite(peak))continue;
  segments.push(`M${x.toFixed(2)} ${(50-peak).toFixed(2)}V${(50+peak).toFixed(2)}`);
 }
 return segments.join('');
}
