import {useEffect,useRef,useState} from 'react';
import {MAX_BACKGROUND_PIXELS} from './core/remove-background';
import {backgroundImageSize} from './lib/background-image-size';
import {withDeadline} from './lib/deadline';
import type {Asset,Clip,Project} from './core/project';

type Preview={base:Project;blob:Blob;url:string;removed:number;width:number;height:number};
/** Si la decodificación termina después de cancelar, aún se libera el bitmap. */
function decodeImage(blob:Blob,signal:AbortSignal):Promise<ImageBitmap> {
 return new Promise((resolve,reject)=>{if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return;}let settled=false;
  const finish=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);fn();};
  const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError'))),timer=setTimeout(()=>finish(()=>reject(new Error('La imagen tardó demasiado en decodificarse.'))),15000);signal.addEventListener('abort',abort,{once:true});
  Promise.resolve().then(()=>{if(settled)throw new DOMException('Cancelado','AbortError');return createImageBitmap(blob);}).then(bitmap=>{if(settled)bitmap.close();else finish(()=>resolve(bitmap));},error=>finish(()=>reject(error)));
 });
}
function processPixels(data:ImageData,x:number,y:number,tolerance:number,signal:AbortSignal):Promise<{buffer:ArrayBuffer;removed:number}> {
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return;}
  let worker:Worker;try{worker=new Worker(new URL('./lib/background-worker.ts',import.meta.url),{type:'module'});}catch(e){reject(e);return;}
  let settled=false;const done=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn();};
  const abort=()=>done(()=>reject(new DOMException('Cancelado','AbortError'))),timer=setTimeout(()=>done(()=>reject(new Error('El procesamiento tardó demasiado.'))),30000);
  signal.addEventListener('abort',abort,{once:true});worker.onerror=()=>done(()=>reject(new Error('No se pudo iniciar el procesador de imágenes.')));
  worker.onmessage=(event:MessageEvent<{buffer?:ArrayBuffer;removed?:number;error?:string}>)=>done(()=>event.data.error?reject(new Error(event.data.error)):event.data.buffer&&typeof event.data.removed==='number'?resolve({buffer:event.data.buffer,removed:event.data.removed}):reject(new Error('Resultado de imagen inválido.')));
  try{worker.postMessage({buffer:data.data.buffer,width:data.width,height:data.height,x,y,tolerance},[data.data.buffer]);}catch(error){done(()=>reject(error));}
 });
}

export function BackgroundPanel({clip,asset,project,blob,url,disabled,onApply}:{clip:Clip;asset?:Asset;project:Project;blob?:Blob;url?:string;disabled:boolean;onApply:(base:Project,clipId:string,blob:Blob,width:number,height:number,signal:AbortSignal)=>Promise<void>}) {
 const [x,setX]=useState(0),[y,setY]=useState(0),[tolerance,setTolerance]=useState(10),[preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const controller=useRef<AbortController|null>(null),image=useRef<HTMLImageElement>(null);
 useEffect(()=>{controller.current?.abort();setPreview(null);setError('');return()=>controller.current?.abort();},[project,clip.id,blob]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);
 const reset=()=>{controller.current?.abort();setPreview(null);setError('');};
 const run=async()=>{if(!blob||busy)return;const c=new AbortController();controller.current=c;setBusy(true);setPreview(null);setError('');let bitmap:ImageBitmap|undefined;try{
  if(!asset||!Number.isInteger(asset.width)||!Number.isInteger(asset.height)||!asset.width||!asset.height||asset.width<1||asset.height<1||asset.width*asset.height>MAX_BACKGROUND_PIXELS||blob.size>20*1024*1024||!['image/png','image/jpeg'].includes(blob.type))throw new Error('Usa PNG o JPG de hasta 4 megapíxeles y 20 MiB, con dimensiones conocidas.');
  const header=await withDeadline(()=>backgroundImageSize(blob),c.signal,15000,'La lectura de la imagen');if(c.signal.aborted)throw new DOMException('Cancelado','AbortError');if(!((header.width===asset.width&&header.height===asset.height)||(header.height===asset.width&&header.width===asset.height)))throw new Error('Las dimensiones de la imagen no coinciden con el proyecto.');
  bitmap=await decodeImage(blob,c.signal);if(c.signal.aborted)throw new DOMException('Cancelado','AbortError');
  if(bitmap.width!==asset.width||bitmap.height!==asset.height||bitmap.width*bitmap.height>MAX_BACKGROUND_PIXELS)throw new Error('Las dimensiones de la imagen no coinciden con el proyecto.');
  const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw new Error('El navegador no permite procesar la imagen.');context.drawImage(bitmap,0,0);const pixels=context.getImageData(0,0,canvas.width,canvas.height),px=Math.min(canvas.width-1,Math.floor(x/100*canvas.width)),py=Math.min(canvas.height-1,Math.floor(y/100*canvas.height));
  const result=await processPixels(pixels,px,py,tolerance,c.signal);if(c.signal.aborted)throw new DOMException('Cancelado','AbortError');context.putImageData(new ImageData(new Uint8ClampedArray(result.buffer),canvas.width,canvas.height),0,0);
  const png=await withDeadline(()=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo crear el PNG.')),'image/png')),c.signal,15000,'La creación del PNG');if(c.signal.aborted)throw new DOMException('Cancelado','AbortError');setPreview({base:project,blob:png,url:URL.createObjectURL(png),removed:result.removed,width:canvas.width,height:canvas.height});
 }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'No se pudo procesar la imagen.');}finally{bitmap?.close();if(controller.current===c){controller.current=null;setBusy(false);}}};
 const apply=async()=>{if(!preview||preview.base!==project||busy)return;const c=new AbortController();controller.current=c;setBusy(true);setError('');try{await onApply(preview.base,clip.id,preview.blob,preview.width,preview.height,c.signal);}catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'No se pudo guardar la imagen.');}finally{if(controller.current===c){controller.current=null;setBusy(false);}}};
 const point=(nextX:number,nextY:number)=>{reset();setX(Math.max(0,Math.min(100,nextX)));setY(Math.max(0,Math.min(100,nextY)));};const current=preview?.base===project?preview:null;
 return <section className="inspector-section background-panel" aria-label="Quitar fondo uniforme"><details><summary>Quitar fondo uniforme</summary><p>Elimina el color conectado al punto elegido, no reconoce personas ni objetos. Funciona mejor con fondos lisos; revisa el resultado.</p>
 {url&&<button className="background-picker" type="button" aria-label="Elegir punto del fondo en la imagen" onClick={e=>{if(e.detail===0)return;const rect=image.current?.getBoundingClientRect();if(rect&&rect.width&&rect.height)point((e.clientX-rect.left)/rect.width*100,(e.clientY-rect.top)/rect.height*100);}}><img ref={image} src={url} alt="Imagen original para seleccionar el fondo"/><span aria-hidden="true" style={{left:`${x}%`,top:`${y}%`}}>⊕</span></button>}
 <label>Posición horizontal <input aria-label="Posición horizontal del fondo" type="range" min="0" max="100" step="1" value={x} onChange={e=>point(Number(e.target.value),y)}/></label><label>Posición vertical <input aria-label="Posición vertical del fondo" type="range" min="0" max="100" step="1" value={y} onChange={e=>point(x,Number(e.target.value))}/></label>
 <label>Tolerancia {tolerance}% <input aria-label="Tolerancia de color" type="range" min="0" max="100" step="1" value={tolerance} onChange={e=>{reset();setTolerance(Number(e.target.value));}}/></label><p>PNG o JPG de hasta 4 megapíxeles y 20 MiB. El original se conserva y el resultado se guarda como PNG.</p>
 <button disabled={disabled||!blob||busy} onClick={()=>void run()}>Previsualizar fondo eliminado</button>{busy&&<button onClick={()=>{controller.current?.abort();}}>Cancelar procesamiento</button>}{!blob&&<p>Vuelve a vincular la imagen para procesarla.</p>}{error&&<p role="alert">{error}</p>}
 {current&&<div><p>Vista previa: {current.removed} píxeles transparentes. Un fondo similar al sujeto también puede borrarse.</p><img className="background-result" src={current.url} alt="Vista previa con el fondo eliminado"/><button disabled={disabled||busy} onClick={()=>void apply()}>Aplicar imagen sin fondo</button></div>}
 </details></section>;
}
