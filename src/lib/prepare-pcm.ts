import {AudioBufferSink,BlobSource,Input,WAVE} from 'mediabunny';
import {withDeadline} from './deadline';
import {buildWaveform} from './waveform';
import {MAX_PREPARED_BLOCKS,MAX_PREPARED_BYTES,MAX_PREPARED_SECONDS,type PreparedAudio,type PreparedBlock} from './prepared-audio';

/** Solo WAVE PCM pequeño y continuo. Ante cualquier duda se usa la decodificación normal. */
export async function preparePcmWave(blob:Blob,signal:AbortSignal):Promise<PreparedAudio|null>{
 if(signal.aborted)return null;
 const input=new Input({source:new BlobSource(blob),formats:[WAVE]});
 const dispose=()=>input.dispose();signal.addEventListener('abort',dispose,{once:true});
 let iterator:ReturnType<AudioBufferSink['buffers']>|undefined;
 try{
  const ask=<T>(operation:()=>Promise<T>)=>withDeadline(operation,signal,3000,'La preparación de audio');
  if(await ask(()=>input.getFormat())!==WAVE)return null;
  const track=await ask(()=>input.getPrimaryAudioTrack());if(!track)return null;
  const codec=await ask(()=>track.getCodec());if(!codec?.startsWith('pcm-'))return null;
  const channels=await ask(()=>track.getNumberOfChannels()),rate=await ask(()=>track.getSampleRate()),duration=await ask(()=>track.computeDuration());
  if(!Number.isInteger(channels)||channels<1||channels>2||!Number.isInteger(rate)||rate<8000||rate>48000||!Number.isFinite(duration)||duration<=0||duration>MAX_PREPARED_SECONDS||Math.ceil(duration*rate)*channels*4>MAX_PREPARED_BYTES)return null;
  if(!(await ask(()=>track.canDecode())))return null;
  iterator=new AudioBufferSink(track).buffers();const blocks:PreparedBlock[]=[];let bytes=0,end=0;
  while(true){
   const next=await ask(()=>iterator!.next());if(next.done)break;const sample=next.value,b=sample.buffer;
   if(!b||b.numberOfChannels!==channels||b.sampleRate!==rate||!Number.isSafeInteger(b.length)||b.length<=0||!Number.isFinite(sample.timestamp)||!Number.isFinite(sample.duration)||sample.duration<=0||Math.abs(sample.timestamp-end)>0.000001||Math.abs(sample.duration-b.length/rate)>0.000001)return null;
   bytes+=b.length*channels*4;if(bytes>MAX_PREPARED_BYTES||blocks.length>=MAX_PREPARED_BLOCKS)return null;
   end=sample.timestamp+sample.duration;blocks.push(sample);
   // Evita procesar una pista entera en una sola ráfaga del hilo de interfaz.
   if(blocks.length%8===0)await ask(()=>new Promise<void>(resolve=>setTimeout(resolve,0)));
  }
  if(!blocks.length||Math.abs(end-duration)>0.001)return null;
  // Una forma de onda es opcional: un fallo de visualización no debe impedir exportar.
  let waveform;try{waveform=await buildWaveform(blocks,duration,signal);}catch{waveform=null;}
  if(signal.aborted)return null;return waveform?{blocks,bytes,waveform}:{blocks,bytes};
 } finally {
  signal.removeEventListener('abort',dispose);input.dispose();
  if(iterator)await withDeadline(()=>iterator!.return(),undefined,1000,'La limpieza del audio preparado').catch(()=>{});
 }
}
