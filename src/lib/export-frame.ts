import {ALL_FORMATS,BlobSource,CanvasSink,Input} from 'mediabunny';
import {activeAt,durationOf,type Project} from '../core/project';
import {visualClipsInPaintOrder} from '../core/clip-order';
import {drawVisualClip} from './render-frame';
import {withDeadline} from './deadline';

/** Imagen PNG del cabezal en resolución nativa, sin abrir medios de audio. */
export async function exportFrame(project:Project,files:ReadonlyMap<string,Blob>,time:number,signal:AbortSignal,stream?:FileSystemWritableFileStream):Promise<Blob|null> {
 const duration=durationOf(project);if(!Number.isFinite(time)||time<0||!duration)throw new Error('Coloca el cabezal en una secuencia con clips.');
 const at=Math.min(time<duration?time:Math.max(0,duration-1/project.fps),duration);
 const width=Math.round(project.width),height=Math.round(project.height);
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>16384||height>16384||width*height>64_000_000)throw new Error('La resolución de la captura supera el límite de 64 megapíxeles.');
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const hidden=new Set(project.tracks.filter(t=>t.hidden).map(t=>t.id));const clips=visualClipsInPaintOrder(project).filter(c=>!hidden.has(c.trackId)&&activeAt(c,at));const used=new Set(clips.map(c=>c.assetId).filter((id):id is string=>!!id));
 const inputs:Input[]=[],images=new Map<string,ImageBitmap>(),videoSinks=new Map<string,CanvasSink>(),videoStarts=new Map<string,number>();
 try{
  for(const asset of project.assets){if(!used.has(asset.id))continue;const blob=files.get(asset.id);if(!blob)throw new Error(`Falta el archivo ${asset.name}. Vuelve a importarlo.`);
   if(asset.kind==='image'){
    let abandoned=false;const pending=createImageBitmap(blob);void pending.then(image=>{if(abandoned)image.close();},()=>{});
    try{const image=await withDeadline(()=>pending,signal,15000,'La lectura de imagen');if(signal.aborted){image.close();throw new DOMException('Cancelado','AbortError');}images.set(asset.id,image);}catch(error){abandoned=true;throw error;}
   }else if(asset.kind==='video'){
    const input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});inputs.push(input);const track=await withDeadline(()=>input.getPrimaryVideoTrack(),signal,15000,'La lectura de video');if(!track||!(await withDeadline(()=>track.canDecode(),signal,15000,'La compatibilidad de video')))throw new Error(`No se puede decodificar el video ${asset.name}.`);videoSinks.set(asset.id,new CanvasSink(track,{poolSize:2}));videoStarts.set(asset.id,await withDeadline(()=>track.getFirstTimestamp(),signal,15000,'El inicio del video'));
   }
  }
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo crear el lienzo de captura.');ctx.fillStyle=project.background??'#000000';ctx.fillRect(0,0,width,height);const renderContext={ctx,width,height,project,images,videoSinks,videoStarts};
  for(const clip of clips){if(signal.aborted)throw new DOMException('Cancelado','AbortError');await drawVisualClip(renderContext,clip,at,signal);}
  const blob=await withDeadline(()=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('No se pudo crear el PNG.')),'image/png')),signal,30000,'La creación del PNG');
  if(stream){await withDeadline(()=>stream.write(blob),signal,30000,'La escritura del PNG');if(signal.aborted)throw new DOMException('Cancelado','AbortError');await withDeadline(()=>stream.close(),signal,30000,'El cierre del PNG');return null;}return blob;
 }finally{inputs.forEach(input=>input.dispose());images.forEach(image=>image.close());}
}
