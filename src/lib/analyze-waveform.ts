import {ADTS,ALL_FORMATS,AudioBufferSink,BlobSource,FLAC,Input,MATROSKA,MP3,MP4,OGG,QTFF,WAVE,WEBM} from 'mediabunny';
import {withDeadline} from './deadline';
import {registerVorbisDecoder} from './vorbis-decoder';
import {MAX_WAVEFORM_BYTES,MAX_WAVEFORM_SECONDS} from './prepared-audio';
import {WAVEFORM_BINS,type Waveform} from './waveform';

/** No confiar en una etiqueta de archivo para seleccionar el decodificador. */
function matchesType(type:string,format:unknown):boolean {
 if(!type)return true;
 if(/^audio\/(wav|wave|x-wav|vnd\.wave)$/.test(type))return format===WAVE;
 if(/^audio\/(mpeg|mp3|x-mp3)$/.test(type))return format===MP3;
 if(/^audio\/(aac|aacp)$/.test(type))return format===ADTS;
 if(/^audio\/(flac|x-flac)$/.test(type))return format===FLAC;
 if(/^(audio\/(ogg|opus)|video\/ogg)$/.test(type))return format===OGG;
 if(/^(audio\/(mp4|x-m4a|m4a)|video\/(mp4|quicktime))$/.test(type))return format===MP4||format===QTFF;
 if(/^(audio|video)\/webm$/.test(type))return format===WEBM||format===MATROSKA;
 return false;
}

/** Solo visualización. Procesa un bloque a la vez y no guarda PCM para exportación. */
export async function analyzeWaveform(blob:Blob,signal:AbortSignal):Promise<Waveform|null>{
 if(signal.aborted||blob.size<=0||blob.size>MAX_WAVEFORM_BYTES)return null;
 registerVorbisDecoder();
 const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS}),dispose=()=>input.dispose();signal.addEventListener('abort',dispose,{once:true});
 let iterator:ReturnType<AudioBufferSink['buffers']>|undefined;
 const ask=<T>(fn:()=>Promise<T>)=>withDeadline(fn,signal,10000,'El análisis de forma de onda');
 const deadline=Date.now()+55000;
 try{
  const format=await ask(()=>input.getFormat());if(!matchesType(blob.type,format))return null;
  const track=await ask(()=>input.getPrimaryAudioTrack());if(!track)return null;
  const channels=await ask(()=>track.getNumberOfChannels()),rate=await ask(()=>track.getSampleRate()),duration=await ask(()=>track.computeDuration()),first=await ask(()=>track.getFirstTimestamp());
  if(!Number.isInteger(channels)||channels<1||channels>2||!Number.isInteger(rate)||rate<8000||rate>96000||!Number.isFinite(duration)||duration<=0||duration>MAX_WAVEFORM_SECONDS||!Number.isFinite(first)||first<-.25||first>.25||!await ask(()=>track.canDecode()))return null;
  const peaks=new Uint8Array(WAVEFORM_BINS);let end=first,blocks=0,samples=0;
  iterator=new AudioBufferSink(track).buffers();
  while(true){
   if(Date.now()>deadline)return null;
   const next=await ask(()=>iterator!.next());if(next.done)break;
   const {buffer,timestamp,duration:span}=next.value;
   blocks++;const trimmedPreroll=blocks===1&&first<0&&timestamp>=first&&timestamp<=0&&timestamp-first<=.25;
   if(blocks>100000||!buffer||buffer.numberOfChannels!==channels||buffer.sampleRate!==rate||!Number.isSafeInteger(buffer.length)||buffer.length<=0||buffer.length>rate*5||!Number.isFinite(timestamp)||!Number.isFinite(span)||span<=0||Math.abs(span-buffer.length/rate)>2/rate||(!trimmedPreroll&&Math.abs(timestamp-end)>2/rate))return null;
   samples+=buffer.length;if(samples>(MAX_WAVEFORM_SECONDS+.5)*rate)return null;
   const left=buffer.getChannelData(0),right=channels===2?buffer.getChannelData(1):left;
   for(let i=0;i<buffer.length;i++){
    const l=left[i],r=right[i];if(!Number.isFinite(l)||!Number.isFinite(r))return null;
    const bin=Math.floor((timestamp+i/rate)/duration*WAVEFORM_BINS);
    if(bin>=0&&bin<WAVEFORM_BINS){const peak=Math.min(255,Math.ceil(Math.max(Math.abs(l),Math.abs(r))*255));if(peak>peaks[bin])peaks[bin]=peak;}
    if(((i+1)&65535)===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted||Date.now()>deadline)return null;}
   }
   end=timestamp+span;
   if((blocks&15)===0){await new Promise<void>(resolve=>setTimeout(resolve,0));if(signal.aborted||Date.now()>deadline)return null;}
  }
  if(signal.aborted||!blocks||Math.abs(end-duration)>.1)return null;
  return {duration,peaks};
 }finally{signal.removeEventListener('abort',dispose);input.dispose();if(iterator)await withDeadline(()=>iterator!.return(),undefined,1000,'La limpieza de forma de onda').catch(()=>{});}
}
