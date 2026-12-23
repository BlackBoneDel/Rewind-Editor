import {ALL_FORMATS,AudioBufferSink,BlobSource,Input} from 'mediabunny';
import type {Clip} from '../core/project';
import {suggestSilences,type SilenceRange,type SilenceSettings,type SilenceWindow} from '../core/silence';
import {withDeadline} from './deadline';
import {registerVorbisDecoder} from './vorbis-decoder';

export const MAX_SILENCE_SECONDS=600;
export const MAX_SILENCE_FILE_BYTES=256*1024*1024;
/** Lee bloques, no guarda el audio completo y no considera discontinuidades como silencio. */
export async function analyzeSilence(blob:Blob,clip:Pick<Clip,'kind'|'start'|'duration'|'offset'>,settings:SilenceSettings,signal:AbortSignal):Promise<SilenceRange[]> {
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 if(clip.kind!=='audio'||!Number.isFinite(clip.start)||clip.start<0||!Number.isFinite(clip.offset)||clip.offset<0||!Number.isFinite(clip.duration)||clip.duration<=0||clip.duration>MAX_SILENCE_SECONDS||blob.size<=0||blob.size>MAX_SILENCE_FILE_BYTES)throw new Error('El análisis admite clips de audio de hasta 10 minutos y archivos de hasta 256 MiB.');
 // Validar antes de abrir un decodificador.
 suggestSilences([],settings);registerVorbisDecoder();
 const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS}),dispose=()=>input.dispose();signal.addEventListener('abort',dispose,{once:true});
 let iterator:ReturnType<AudioBufferSink['buffers']>|undefined;const deadline=Date.now()+90000;
 const ask=<T>(fn:()=>Promise<T>)=>withDeadline(fn,signal,15000,'El análisis de silencios');
 try{
  const track=await ask(()=>input.getPrimaryAudioTrack());if(!track)throw new Error('No se encontró audio en el archivo.');
  const channels=await ask(()=>track.getNumberOfChannels()),rate=await ask(()=>track.getSampleRate());
  if(!Number.isInteger(channels)||channels<1||channels>2||!Number.isInteger(rate)||rate<8000||rate>96000)throw new Error('El análisis admite audio mono o estéreo de 8 a 96 kHz.');
  if(!await ask(()=>track.canDecode()))throw new Error('Este navegador no puede decodificar el audio para analizarlo.');
  const windowFrames=Math.max(1,Math.round(rate*.02)),totalFrames=Math.floor(clip.duration*rate+1e-6),windows:SilenceWindow[]=[];
  let frames=0,count=0,sumL=0,sumR=0,windowStart=0,blocks=0;const from=clip.offset,to=clip.offset+clip.duration;
  iterator=new AudioBufferSink(track).buffers(from,to);
  while(frames<totalFrames){
   if(Date.now()>deadline)throw new Error('El análisis de silencios tardó demasiado.');
   const next=await ask(()=>iterator!.next());if(next.done)break;if(++blocks>100000)throw new Error('El audio contiene demasiados bloques.');if((blocks&255)===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted)throw new DOMException('Cancelado','AbortError');}const {buffer,timestamp,duration}=next.value;
   if(!Number.isFinite(timestamp)||!Number.isFinite(duration)||!buffer||buffer.numberOfChannels!==channels||buffer.sampleRate!==rate||buffer.length<=0||buffer.length>rate*5||Math.abs(duration-buffer.length/rate)>2/rate)throw new Error('El audio tiene bloques inválidos para analizar.');
   const target=from+frames/rate,startIndex=Math.max(0,Math.round((target-timestamp)*rate));
   if(startIndex>=buffer.length)continue;
   const actual=timestamp+startIndex/rate;if(Math.abs(actual-target)>2/rate)throw new Error('El audio tiene muestras discontinuas; no se aplicaron cortes.');
   const left=buffer.getChannelData(0),right=channels===2?buffer.getChannelData(1):left,last=Math.min(buffer.length,startIndex+(totalFrames-frames));
   for(let i=startIndex;i<last;i++){
    const l=left[i],r=right[i];if(!Number.isFinite(l)||!Number.isFinite(r))throw new Error('El audio contiene muestras inválidas.');sumL+=l*l;sumR+=r*r;count++;frames++;
    if(count===windowFrames){windows.push({start:clip.start+windowStart/rate,end:clip.start+frames/rate,rms:Math.sqrt(Math.max(sumL,sumR)/count)});windowStart=frames;count=0;sumL=0;sumR=0;}
    if((frames&65535)===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted)throw new DOMException('Cancelado','AbortError');if(Date.now()>deadline)throw new Error('El análisis de silencios tardó demasiado.');}
   }
  }
  // Sin muestras completas no se proponen cortes: evita borrar el final por errores de duración.
  if(frames<totalFrames-1)throw new Error('Faltan muestras en el audio; no se aplicaron cortes.');
  return suggestSilences(windows,settings);
 }finally{signal.removeEventListener('abort',dispose);input.dispose();if(iterator)await withDeadline(()=>iterator!.return(),undefined,1000,'La limpieza del análisis').catch(()=>{});}
}
