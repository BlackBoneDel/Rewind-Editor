import {ALL_FORMATS,AudioBufferSink,BlobSource,Input} from 'mediabunny';
import type {Project} from '../core/project';
import {animatedValue} from '../core/animation';
import {resolveExportRange,type ExportRange} from '../core/export-range';
import {withDeadline} from './deadline';
import {LazyAudioStream} from './lazy-audio-stream';
import {preparedAudioRange,type PreparedAudio} from './prepared-audio';
import {prepareCodecSubsystem} from './codec-preflight';
import {registerVorbisDecoder} from './vorbis-decoder';

export interface WavOptions {sampleRate:44100|48000;channels:1|2}
const MAX_MEMORY=256*1024*1024;
/** PCM mono o estéreo de 16 bits. Sin escritura directa, limita el archivo en memoria. */
export async function exportWav(project:Project,files:ReadonlyMap<string,Blob>,progress:(n:number)=>void,signal:AbortSignal,stream?:FileSystemWritableFileStream,prepared?:ReadonlyMap<Blob,PreparedAudio>,range?:ExportRange,options:WavOptions={sampleRate:48000,channels:2}):Promise<Blob|null>{
 const RATE=options.sampleRate,CHANNELS=options.channels,BYTES_PER_FRAME=CHANNELS*2;
 if((RATE!==44100&&RATE!==48000)||(CHANNELS!==1&&CHANNELS!==2))throw new Error('Formato WAV no compatible.');
 const {start,end}=resolveExportRange(project,range),duration=end-start,frames=Math.ceil(duration*RATE),size=frames*BYTES_PER_FRAME;
 if(!Number.isSafeInteger(frames)||frames<=0||size>0xffffffff-36)throw new Error('El intervalo supera el límite de tamaño del formato WAV.');
 if(!stream&&size+44>MAX_MEMORY)throw new Error('Este WAV supera 256 MiB en memoria. Usa un intervalo menor o un navegador que permita guardar directamente.');
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 registerVorbisDecoder();await prepareCodecSubsystem();if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const candidates=project.clips.filter(c=>(c.kind==='audio'||c.kind==='video')&&c.assetId&&c.start<end&&c.start+c.duration>start&&!project.tracks.find(t=>t.id===c.trackId)?.muted&&(c.volume>0||!!c.keyframes?.volume?.some(k=>k.value>0)));
 const used=new Set(candidates.map(c=>c.assetId!)),inputs:Input[]=[],sinks=new Map<string,AudioBufferSink>();
 try{
  for(const asset of project.assets){if(!used.has(asset.id))continue;const blob=files.get(asset.id);if(!blob)throw new Error(`Falta el archivo ${asset.name}. Vuelve a importarlo.`);const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});inputs.push(input);const track=await withDeadline(()=>input.getPrimaryAudioTrack(),signal,15000,'La lectura de audio');if(!track){if(asset.kind==='audio')throw new Error(`No se encontró una pista de audio en ${asset.name}.`);continue;}if(!(await withDeadline(()=>track.canDecode(),signal,15000,'La compatibilidad de audio')))throw new Error(`No se puede decodificar el audio de ${asset.name}.`);sinks.set(asset.id,new AudioBufferSink(track));}
  const audible=candidates.filter(c=>sinks.has(c.assetId!));if(!audible.length)throw new Error('No hay audio audible en el intervalo seleccionado.');
  const header=new ArrayBuffer(44),view=new DataView(header),word=(offset:number,s:string)=>{for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i));};word(0,'RIFF');view.setUint32(4,36+size,true);word(8,'WAVE');word(12,'fmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,CHANNELS,true);view.setUint32(24,RATE,true);view.setUint32(28,RATE*BYTES_PER_FRAME,true);view.setUint16(32,BYTES_PER_FRAME,true);view.setUint16(34,16,true);word(36,'data');view.setUint32(40,size,true);
  const parts:BlobPart[]=[];const write=async(bytes:Uint8Array)=>{if(signal.aborted)throw new DOMException('Cancelado','AbortError');if(stream)await withDeadline(()=>stream.write(new Blob([bytes as BlobPart])),signal,30000,'La escritura del WAV');else parts.push(bytes as BlobPart);};await write(new Uint8Array(header));
  const streams=audible.map(c=>({clip:c,iter:new LazyAudioStream(()=>{const blob=files.get(c.assetId!)!,ready=prepared?.get(blob),from=c.offset+Math.max(0,start-c.start),to=c.offset+Math.min(c.duration,end-c.start);return ready?preparedAudioRange(ready,from,to):sinks.get(c.assetId!)!.buffers(from,to);}),current:null as Awaited<ReturnType<AudioBufferSink['getBuffer']>>}));
  try{for(let pos=0;pos<frames;pos+=RATE){if(signal.aborted)throw new DOMException('Cancelado','AbortError');const length=Math.min(RATE,frames-pos),out=new AudioBuffer({length,numberOfChannels:2,sampleRate:RATE});
   for(const entry of streams){const c=entry.clip,from=Math.max(pos/RATE,c.start-start),to=Math.min((pos+length)/RATE,c.start+c.duration-start);if(to<=from)continue;
    while(true){if(!entry.current){const next=await withDeadline(()=>entry.iter.next(),signal,15000,'La decodificación de audio');if(next.done)break;entry.current=next.value;}const sample=entry.current,sampleStart=c.start+sample.timestamp-c.offset-start,sampleEnd=sampleStart+sample.duration;if(sampleEnd<=from){entry.current=null;continue;}if(sampleStart>=to)break;const a=Math.max(from,sampleStart),b=Math.min(to,sampleEnd);
     for(let ch=0;ch<2;ch++){const dest=out.getChannelData(ch),src=sample.buffer.getChannelData(Math.min(ch,sample.buffer.numberOfChannels-1)),first=Math.max(0,Math.ceil(a*RATE-pos)),last=Math.min(length,Math.ceil(b*RATE-pos));for(let i=first;i<last;i++){const index=Math.floor((pos/RATE+i/RATE-sampleStart)*sample.buffer.sampleRate);if(index>=0&&index<src.length)dest[i]+=src[index]*(c.keyframes?.volume?.length?animatedValue(c,'volume',start+(pos+i)/RATE):c.volume);}}
     if(sampleEnd<=to+1e-9)entry.current=null;else break;
    }
    if(c.start+c.duration-start<=(pos+length)/RATE){entry.current=null;await withDeadline(()=>entry.iter.close(),undefined,1000,'La limpieza del audio');}
   }
   const bytes=new Uint8Array(length*BYTES_PER_FRAME),pcm=new DataView(bytes.buffer);for(let i=0;i<length;i++)for(let ch=0;ch<CHANNELS;ch++){const value=CHANNELS===1?(out.getChannelData(0)[i]+out.getChannelData(1)[i])/2:out.getChannelData(ch)[i],sample=Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;pcm.setInt16((i*CHANNELS+ch)*2,Math.round(sample<0?sample*32768:sample*32767),true);}await write(bytes);progress((pos+length)/frames);
  }}finally{await Promise.allSettled(streams.map(s=>withDeadline(()=>s.iter.close(),undefined,1000,'La limpieza del audio')));}
  if(signal.aborted)throw new DOMException('Cancelado','AbortError');if(stream){await withDeadline(()=>stream.close(),signal,30000,'El cierre del WAV');return null;}return new Blob(parts,{type:'audio/wav'});
 }finally{inputs.forEach(input=>input.dispose());}
}
