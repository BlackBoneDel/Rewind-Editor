import { ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Output, QUALITY_HIGH, StreamTarget, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import type { Project } from '../core/project';
import { activeAt } from '../core/project';
import {exportVideoSize} from '../core/export-size';
import { resolveExportRange, type ExportRange } from '../core/export-range';
import { animatedValue } from '../core/animation';
import { visualClipsInPaintOrder } from '../core/clip-order';
import { drawVisualClip } from './render-frame';
import { runCooperatingJobs } from './jobs';
import { prepareCodecSubsystem } from './codec-preflight';
import { checkAudioCodec, chooseVideoCodec } from './codec-query';
import { withDeadline } from './deadline';
import {decodeImage} from './decode-image';
import { LazyAudioStream } from './lazy-audio-stream';
import { preparedAudioRange, type PreparedAudio } from './prepared-audio';
import { registerVorbisDecoder } from './vorbis-decoder';

/** A deliberately conservative first exporter. Uses bounded decoded audio blocks and no upload. */
export async function exportProject(project: Project, files: Map<string, Blob>, onProgress: (n:number)=>void, signal:AbortSignal, fileStream?:FileSystemWritableFileStream, exportHeight=720, preparedAudio?:ReadonlyMap<Blob,PreparedAudio>,range?:ExportRange): Promise<Blob | null> {
  const { fps }=project; const {width,height}=exportVideoSize(project,exportHeight);
  const {start:rangeStart,end:rangeEnd}=resolveExportRange(project,range),duration=rangeEnd-rangeStart;
  if(!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width>16384 || height>16384) throw new Error('La relación de aspecto produce una resolución no compatible.');
  if (!duration) throw new Error('Añade un clip antes de exportar.');
  if (typeof VideoEncoder==='undefined') throw new Error('Este navegador no permite exportar: WebCodecs no está disponible.');
  registerVorbisDecoder();
  await prepareCodecSubsystem();
  if(signal.aborted)throw new DOMException('Cancelado','AbortError');
  const codec = await chooseVideoCodec(codec=>canEncodeVideo(codec,{width,height,frameRate:fps}),signal);
  if (!codec) throw new Error(`Este navegador no ofrece VP8 o VP9 para ${width} × ${height} a ${fps} fps. Prueba una resolución menor.`);
  const inputs:Input[]=[]; const videoSinks=new Map<string,CanvasSink>(); const videoStarts=new Map<string,number>(); const audioTracks=new Map<string, AudioBufferSink>(); const images=new Map<string,ImageBitmap>();
  const usedAssets=new Set(project.clips.filter(c=>c.start<rangeEnd&&c.start+c.duration>rangeStart).map(c=>c.assetId).filter((id):id is string=>!!id));
  try {
    for (const asset of project.assets) {
      if (!usedAssets.has(asset.id)) continue;
      const blob=files.get(asset.id); if (!blob) throw new Error(`Falta el archivo ${asset.name}. Vuelve a importarlo.`);
      if (asset.kind==='image') { images.set(asset.id,await decodeImage(blob,signal)); continue; }
      const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS}); inputs.push(input);
      if (asset.kind==='video') { const track=await withDeadline(()=>input.getPrimaryVideoTrack(),signal,15000,'La lectura de vídeo'); if (!track || !(await withDeadline(()=>track.canDecode(),signal,15000,'La compatibilidad de vídeo'))) throw new Error(`No se puede decodificar el video ${asset.name}.`); videoSinks.set(asset.id,new CanvasSink(track,{poolSize:2})); videoStarts.set(asset.id,await withDeadline(()=>track.getFirstTimestamp(),signal,15000,'El inicio del vídeo')); }
      const audio=await withDeadline(()=>input.getPrimaryAudioTrack(),signal,15000,'La lectura de audio'); if (asset.kind==='audio' && !audio) throw new Error(`No se encontró una pista de audio en ${asset.name}.`); if (audio) { if (!(await withDeadline(()=>audio.canDecode(),signal,15000,'La compatibilidad de audio'))) throw new Error(`No se puede decodificar el audio de ${asset.name}.`); audioTracks.set(asset.id,new AudioBufferSink(audio)); }
    }
    const audible=project.clips.filter(c=>c.start<rangeEnd&&c.start+c.duration>rangeStart&&c.assetId && audioTracks.has(c.assetId) && !project.tracks.find(t=>t.id===c.trackId)?.muted && (c.volume>0 || !!c.keyframes?.volume?.some(key=>key.value>0)));
    if (audible.length && !(await checkAudioCodec(()=>canEncodeAudio('opus',{numberOfChannels:2,sampleRate:48000}),signal))) throw new Error('Este navegador no puede codificar el audio Opus necesario para esta exportación.');
    const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height; const ctx=canvas.getContext('2d'); if(!ctx) throw new Error('No se pudo crear el lienzo de exportación.');
    const target=fileStream ? new StreamTarget(new WritableStream({write: chunk=>withDeadline(()=>fileStream.write({type:'write',position:chunk.position,data:chunk.data}),signal,30000,'La escritura del WebM'),close:()=>withDeadline(()=>fileStream.close(),signal,30000,'El cierre del WebM'),abort:reason=>withDeadline(()=>fileStream.abort(reason),undefined,2000,'La cancelación del WebM')})) : new BufferTarget(); const output=new Output({format:new WebMOutputFormat(),target}); const videoSource=new CanvasSource(canvas,{codec,quality:QUALITY_HIGH}); output.addVideoTrack(videoSource,{frameRate:fps}); const audioSource=audible.length ? new AudioBufferSource({codec:'opus',quality:QUALITY_HIGH}) : null; if(audioSource) output.addAudioTrack(audioSource); await output.start();
    // Fijar el orden visual una vez para todos los fotogramas.
    const hiddenTracks=new Set(project.tracks.filter(track=>track.hidden).map(track=>track.id));
    const visualClips=visualClipsInPaintOrder(project).filter(clip=>!hiddenTracks.has(clip.trackId));
    const renderContext={ctx,width,height,project,videoSinks,videoStarts,images};
    const videoJob=async(jobSignal:AbortSignal)=>{const n=Math.ceil(duration*fps); for(let i=0;i<n;i++){ if(jobSignal.aborted) throw new DOMException('Cancelado','AbortError'); const t=rangeStart+i/fps; ctx.fillStyle=project.background??'#000000';ctx.fillRect(0,0,width,height); for(const clip of visualClips)if(activeAt(clip,t))await drawVisualClip(renderContext,clip,t,jobSignal); await videoSource.add(i/fps,Math.min(1/fps,duration-i/fps)); onProgress((i+1)/n); } videoSource.close(); };
    const audioJob=async(jobSignal:AbortSignal)=>{ if(!audioSource) return; const rate=48000, block=48000; const streams=audible.map(c=>({ clip:c, iter:new LazyAudioStream(()=>{const blob=files.get(c.assetId!),ready=blob&&preparedAudio?.get(blob);const from=c.offset+Math.max(0,rangeStart-c.start),to=c.offset+Math.min(c.duration,rangeEnd-c.start);return ready?preparedAudioRange(ready,from,to):audioTracks.get(c.assetId!)!.buffers(from,to);}), current:null as Awaited<ReturnType<AudioBufferSink['getBuffer']>> })); try { for(let pos=0;pos<Math.ceil(duration*rate);pos+=block){ if(jobSignal.aborted) throw new DOMException('Cancelado','AbortError'); const length=Math.min(block,Math.ceil(duration*rate)-pos); const out=new AudioBuffer({length,numberOfChannels:2,sampleRate:rate}); for(const stream of streams){ const c=stream.clip; const from=Math.max(pos/rate,c.start-rangeStart), to=Math.min((pos+length)/rate,c.start+c.duration-rangeStart); if(to<=from)continue; while(true){ if(!stream.current){ const next=await withDeadline(()=>stream.iter.next(),jobSignal,15000,'La decodificación de audio'); if(next.done)break; stream.current=next.value; } const sample=stream.current; const sampleStart=c.start + sample.timestamp-c.offset-rangeStart, sampleEnd=sampleStart+sample.duration; if(sampleEnd<=from){stream.current=null;continue;} if(sampleStart>=to)break; const a=Math.max(from,sampleStart),b=Math.min(to,sampleEnd); for(let ch=0;ch<2;ch++){const dest=out.getChannelData(ch), src=sample.buffer.getChannelData(Math.min(ch,sample.buffer.numberOfChannels-1)); const begin=Math.max(0,Math.ceil(a*rate-pos)), end=Math.min(length,Math.ceil(b*rate-pos)); for(let i=begin;i<end;i++){const srcIndex=Math.floor((pos/rate+i/rate-sampleStart)*sample.buffer.sampleRate); if(srcIndex>=0 && srcIndex<src.length)dest[i]+=src[srcIndex]*(c.keyframes?.volume?.length?animatedValue(c,'volume',rangeStart+(pos+i)/rate):c.volume); }} if(sampleEnd<=to+1e-9)stream.current=null; else break; } if(c.start+c.duration-rangeStart<=(pos+length)/rate){stream.current=null;await withDeadline(()=>stream.iter.close(),jobSignal,1000,'La limpieza del audio');} } await audioSource.add(out); } audioSource.close(); } finally { await Promise.allSettled(streams.map(s=>withDeadline(()=>s.iter.close(),undefined,1000,'La limpieza del audio'))); } };
    try { await runCooperatingJobs(signal,[videoJob,audioJob]); await output.finalize(); } catch(e){ await withDeadline(()=>output.cancel(),undefined,2000,'La cancelación del WebM').catch(()=>{}); throw e; }
    if(target instanceof BufferTarget){if(!target.buffer)throw new Error('No se pudo finalizar el archivo.');return new Blob([target.buffer],{type:'video/webm'});} return null;
  } finally { inputs.forEach(i=>i.dispose()); images.forEach(i=>i.close()); }
}
