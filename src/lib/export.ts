import { ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Output, QUALITY_HIGH, StreamTarget, WebMOutputFormat, canEncodeAudio, canEncodeVideo } from 'mediabunny';
import type { Project, Clip } from '../core/project';
import { activeAt } from '../core/project';
import { resolveExportRange, type ExportRange } from '../core/export-range';
import { animatedValue, resolveClipAt } from '../core/animation';
import { mediaGeometry } from '../core/media-fit';
import { wipeShape } from '../core/wipe';
import { visualClipsInPaintOrder } from '../core/clip-order';
import { adjustmentsOf, filterString, hasAdjustments } from '../core/effects';
import { runCooperatingJobs } from './jobs';
import { prepareCodecSubsystem } from './codec-preflight';
import { checkAudioCodec, chooseVideoCodec } from './codec-query';
import { withDeadline } from './deadline';
import { LazyAudioStream } from './lazy-audio-stream';
import { preparedAudioRange, type PreparedAudio } from './prepared-audio';
import { registerVorbisDecoder } from './vorbis-decoder';

/** A deliberately conservative first exporter. Uses bounded decoded audio blocks and no upload. */
export async function exportProject(project: Project, files: Map<string, Blob>, onProgress: (n:number)=>void, signal:AbortSignal, fileStream?:FileSystemWritableFileStream, exportHeight=720, preparedAudio?:ReadonlyMap<Blob,PreparedAudio>,range?:ExportRange): Promise<Blob | null> {
  const { fps }=project; const height=exportHeight, width=Math.max(2,Math.round((height*project.width/project.height)/2)*2);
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
      if (asset.kind==='image') { images.set(asset.id,await createImageBitmap(blob)); continue; }
      const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS}); inputs.push(input);
      if (asset.kind==='video') { const track=await input.getPrimaryVideoTrack(); if (!track || !(await track.canDecode())) throw new Error(`No se puede decodificar el video ${asset.name}.`); videoSinks.set(asset.id,new CanvasSink(track,{poolSize:2})); videoStarts.set(asset.id,await track.getFirstTimestamp()); }
      const audio=await input.getPrimaryAudioTrack(); if (asset.kind==='audio' && !audio) throw new Error(`No se encontró una pista de audio en ${asset.name}.`); if (audio) { if (!(await audio.canDecode())) throw new Error(`No se puede decodificar el audio de ${asset.name}.`); audioTracks.set(asset.id,new AudioBufferSink(audio)); }
    }
    const audible=project.clips.filter(c=>c.start<rangeEnd&&c.start+c.duration>rangeStart&&c.assetId && audioTracks.has(c.assetId) && !project.tracks.find(t=>t.id===c.trackId)?.muted && (c.volume>0 || !!c.keyframes?.volume?.some(key=>key.value>0)));
    if (audible.length && !(await checkAudioCodec(()=>canEncodeAudio('opus',{numberOfChannels:2,sampleRate:48000}),signal))) throw new Error('Este navegador no puede codificar el audio Opus necesario para esta exportación.');
    const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height; const ctx=canvas.getContext('2d'); if(!ctx) throw new Error('No se pudo crear el lienzo de exportación.');
    const target=fileStream ? new StreamTarget(new WritableStream({write: chunk=>fileStream.write({type:'write',position:chunk.position,data:chunk.data}),close:()=>fileStream.close(),abort:reason=>fileStream.abort(reason)})) : new BufferTarget(); const output=new Output({format:new WebMOutputFormat(),target}); const videoSource=new CanvasSource(canvas,{codec,quality:QUALITY_HIGH}); output.addVideoTrack(videoSource,{frameRate:fps}); const audioSource=audible.length ? new AudioBufferSource({codec:'opus',quality:QUALITY_HIGH}) : null; if(audioSource) output.addAudioTrack(audioSource); await output.start();
    // Fijar el orden visual una vez para todos los fotogramas.
    const hiddenTracks=new Set(project.tracks.filter(track=>track.hidden).map(track=>track.id));
    const visualClips=visualClipsInPaintOrder(project).filter(clip=>!hiddenTracks.has(clip.trackId));
    const draw = async (original:Clip,t:number,jobSignal:AbortSignal) => {
      const c=resolveClipAt(original,t);
      ctx.save(); ctx.globalAlpha=Math.max(0,Math.min(1,c.opacity)); ctx.translate(width/2+c.x*width/project.width,height/2+c.y*height/project.height); ctx.rotate(c.rotation*Math.PI/180); ctx.scale(c.scale,c.scale); if(c.kind==='image'||c.kind==='video')ctx.scale(c.flipX?-1:1,c.flipY?-1:1);
      const reveal=wipeShape(c,t);if(reveal){ctx.beginPath();if(reveal.type==='rect'){const r=reveal.rect;ctx.rect(-width/2+r.x*width,-height/2+r.y*height,r.width*width,r.height*height);}else if(reveal.type==='ellipse'){ctx.ellipse(-width/2+reveal.x*width,-height/2+reveal.y*height,reveal.radius*width,reveal.radius*height,0,0,2*Math.PI);}else{reveal.points.forEach((point,i)=>{const x=-width/2+point.x*width,y=-height/2+point.y*height;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.closePath();}ctx.clip();}
      if(c.kind==='text') {
        const fontSize=(c.fontSize || 54)*height/project.height,lines=(c.text || '').split('\n');
        ctx.textAlign=c.textAlign??'center';ctx.textBaseline='middle';ctx.font=`${c.italic?'italic ':''}${c.fontWeight??700} ${fontSize}px sans-serif`;
        if(c.bubbleColor){
          const boxWidth=width*(c.bubbleWidth??70)/100,boxHeight=fontSize*(lines.length*1.15+.4),r=Math.min(fontSize*.55,boxWidth/2,boxHeight/2),x=-boxWidth/2,y=-boxHeight/2;
          ctx.fillStyle=c.bubbleColor;ctx.beginPath();ctx.moveTo(x+r,y);ctx.lineTo(x+boxWidth-r,y);ctx.quadraticCurveTo(x+boxWidth,y,x+boxWidth,y+r);ctx.lineTo(x+boxWidth,y+boxHeight-r);ctx.quadraticCurveTo(x+boxWidth,y+boxHeight,x+boxWidth-r,y+boxHeight);ctx.lineTo(x+r,y+boxHeight);ctx.quadraticCurveTo(x,y+boxHeight,x,y+boxHeight-r);ctx.lineTo(x,y+r);ctx.quadraticCurveTo(x,y,x+r,y);ctx.closePath();ctx.fill();
          ctx.save();ctx.beginPath();ctx.rect(x+fontSize*.35,y,Math.max(0,boxWidth-fontSize*.7),boxHeight);ctx.clip();
        }
        if(!c.bubbleColor){ctx.save();ctx.beginPath();const textHeight=fontSize*1.15*lines.length;ctx.rect(-width*.45,-textHeight/2,width*.9,textHeight);ctx.clip();}
        ctx.fillStyle=c.color || '#ffffff';ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=8;
        const textHalf=c.bubbleColor?Math.max(0,width*(c.bubbleWidth??70)/200-fontSize*.35):width*.45;const textX=c.textAlign==='left'?-textHalf:c.textAlign==='right'?textHalf:0;
        for(let i=0;i<lines.length;i++){const y=(i-(lines.length-1)/2)*fontSize*1.15;ctx.fillText(lines[i],textX,y);}
        ctx.restore();
      }
      else if(c.assetId) { if(hasAdjustments(c) && !('filter' in ctx))throw new Error('Este navegador no permite exportar los ajustes de color.'); if('filter' in ctx)ctx.filter=filterString(adjustmentsOf(c),width/project.width); const source=c.kind==='image' ? images.get(c.assetId) : (await withDeadline(()=>videoSinks.get(c.assetId!)!.getCanvas(Math.max(videoStarts.get(c.assetId!)??0,c.offset+t-c.start)),jobSignal,15000,'La decodificación de vídeo'))?.canvas; if(!source)throw new Error(`No se pudo obtener un frame de ${c.name} en ${t.toFixed(2)} s.`); const geometry=mediaGeometry(source.width,source.height,width,height,c.fit??'contain',c.cropX??50,c.cropY??50);if(!geometry)throw new Error(`Las dimensiones de ${c.name} no son válidas.`);const {sx,sy,sw,sh,dx,dy,dw,dh}=geometry;ctx.drawImage(source,sx,sy,sw,sh,dx,dy,dw,dh); }
      ctx.restore();
    };
    const videoJob=async(jobSignal:AbortSignal)=>{const n=Math.ceil(duration*fps); for(let i=0;i<n;i++){ if(jobSignal.aborted) throw new DOMException('Cancelado','AbortError'); const t=rangeStart+i/fps; ctx.fillStyle=project.background??'#000000';ctx.fillRect(0,0,width,height); for(const clip of visualClips)if(activeAt(clip,t))await draw(clip,t,jobSignal); await videoSource.add(i/fps,Math.min(1/fps,duration-i/fps)); onProgress((i+1)/n); } videoSource.close(); };
    const audioJob=async(jobSignal:AbortSignal)=>{ if(!audioSource) return; const rate=48000, block=48000; const streams=audible.map(c=>({ clip:c, iter:new LazyAudioStream(()=>{const blob=files.get(c.assetId!),ready=blob&&preparedAudio?.get(blob);const from=c.offset+Math.max(0,rangeStart-c.start),to=c.offset+Math.min(c.duration,rangeEnd-c.start);return ready?preparedAudioRange(ready,from,to):audioTracks.get(c.assetId!)!.buffers(from,to);}), current:null as Awaited<ReturnType<AudioBufferSink['getBuffer']>> })); try { for(let pos=0;pos<Math.ceil(duration*rate);pos+=block){ if(jobSignal.aborted) throw new DOMException('Cancelado','AbortError'); const length=Math.min(block,Math.ceil(duration*rate)-pos); const out=new AudioBuffer({length,numberOfChannels:2,sampleRate:rate}); for(const stream of streams){ const c=stream.clip; const from=Math.max(pos/rate,c.start-rangeStart), to=Math.min((pos+length)/rate,c.start+c.duration-rangeStart); if(to<=from)continue; while(true){ if(!stream.current){ const next=await withDeadline(()=>stream.iter.next(),jobSignal,15000,'La decodificación de audio'); if(next.done)break; stream.current=next.value; } const sample=stream.current; const sampleStart=c.start + sample.timestamp-c.offset-rangeStart, sampleEnd=sampleStart+sample.duration; if(sampleEnd<=from){stream.current=null;continue;} if(sampleStart>=to)break; const a=Math.max(from,sampleStart),b=Math.min(to,sampleEnd); for(let ch=0;ch<2;ch++){const dest=out.getChannelData(ch), src=sample.buffer.getChannelData(Math.min(ch,sample.buffer.numberOfChannels-1)); const begin=Math.max(0,Math.ceil(a*rate-pos)), end=Math.min(length,Math.ceil(b*rate-pos)); for(let i=begin;i<end;i++){const srcIndex=Math.floor((pos/rate+i/rate-sampleStart)*sample.buffer.sampleRate); if(srcIndex>=0 && srcIndex<src.length)dest[i]+=src[srcIndex]*(c.keyframes?.volume?.length?animatedValue(c,'volume',rangeStart+(pos+i)/rate):c.volume); }} if(sampleEnd<=to+1e-9)stream.current=null; else break; } if(c.start+c.duration-rangeStart<=(pos+length)/rate){stream.current=null;await withDeadline(()=>stream.iter.close(),jobSignal,1000,'La limpieza del audio');} } await audioSource.add(out); } audioSource.close(); } finally { await Promise.allSettled(streams.map(s=>withDeadline(()=>s.iter.close(),undefined,1000,'La limpieza del audio'))); } };
    try { await runCooperatingJobs(signal,[videoJob,audioJob]); await output.finalize(); } catch(e){ await output.cancel().catch(()=>{}); throw e; }
    if(target instanceof BufferTarget){if(!target.buffer)throw new Error('No se pudo finalizar el archivo.');return new Blob([target.buffer],{type:'video/webm'});} return null;
  } finally { inputs.forEach(i=>i.dispose()); images.forEach(i=>i.close()); }
}
