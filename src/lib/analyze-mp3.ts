import {AudioBufferSink,BlobSource,Input,MP3} from 'mediabunny';
import {withDeadline} from './deadline';
import {MAX_PREPARED_BYTES,MAX_PREPARED_SECONDS,type PreparedBlock} from './prepared-audio';
import {buildWaveform,type Waveform} from './waveform';

/** Solo visualización: MP3 pequeño, mono/estéreo y marcas continuas; nunca se usa para exportar. */
export async function analyzeMp3Waveform(blob:Blob,signal:AbortSignal):Promise<Waveform|null>{
 if(signal.aborted||blob.size<=0||blob.size>MAX_PREPARED_BYTES)return null;
 const input=new Input({source:new BlobSource(blob),formats:[MP3]}),dispose=()=>input.dispose();signal.addEventListener('abort',dispose,{once:true});
 let iterator:ReturnType<AudioBufferSink['buffers']>|undefined;
 try{
  const ask=<T>(operation:()=>Promise<T>)=>withDeadline(operation,signal,3000,'El análisis de forma de onda');
  if(await ask(()=>input.getFormat())!==MP3)return null;
  const track=await ask(()=>input.getPrimaryAudioTrack());if(!track||await ask(()=>track.getCodec())!=='mp3')return null;
  const channels=await ask(()=>track.getNumberOfChannels()),rate=await ask(()=>track.getSampleRate()),duration=await ask(()=>track.computeDuration()),first=await ask(()=>track.getFirstTimestamp());
  if(!Number.isInteger(channels)||channels<1||channels>2||!Number.isInteger(rate)||rate<8000||rate>48000||!Number.isFinite(duration)||duration<=0||duration>MAX_PREPARED_SECONDS||!Number.isFinite(first)||first<-.15||first>.15||Math.ceil((duration+Math.max(0,-first))*rate)*channels*4>MAX_PREPARED_BYTES)return null;
  if(!(await ask(()=>track.canDecode())))return null;
  iterator=new AudioBufferSink(track).buffers();const blocks:PreparedBlock[]=[];let bytes=0,end=first;
  while(true){const next=await ask(()=>iterator!.next());if(next.done)break;const sample=next.value,b=sample.buffer;
   if(!b||b.numberOfChannels!==channels||b.sampleRate!==rate||!Number.isSafeInteger(b.length)||b.length<=0||!Number.isFinite(sample.timestamp)||!Number.isFinite(sample.duration)||sample.duration<=0||Math.abs(sample.timestamp-end)>.000001||Math.abs(sample.duration-b.length/rate)>.000001)return null;
   bytes+=b.length*channels*4;if(bytes>MAX_PREPARED_BYTES||blocks.length>=512)return null;
   end=sample.timestamp+sample.duration;blocks.push(sample);if(blocks.length%8===0)await ask(()=>new Promise<void>(resolve=>setTimeout(resolve,0)));
  }
  if(!blocks.length||Math.abs(end-duration)>.001)return null;
  return await buildWaveform(blocks,duration,signal);
 }finally{signal.removeEventListener('abort',dispose);input.dispose();if(iterator)await withDeadline(()=>iterator!.return(),undefined,1000,'La limpieza de forma de onda').catch(()=>{});}
}
