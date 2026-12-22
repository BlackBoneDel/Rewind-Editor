import {useEffect,useRef,useState} from 'react';
import {MAX_BACKGROUND_PIXELS} from './core/remove-background';
import {backgroundImageSize} from './lib/background-image-size';
import {decodeImage} from './lib/decode-image';
import {withDeadline} from './lib/deadline';
import type {Asset,Clip,Project} from './core/project';

type Preview={base:Project;revision:number;blob:Blob;url:string;width:number;height:number};
function segment(bitmap:ImageBitmap,signal:AbortSignal):Promise<{buffer:ArrayBuffer;width:number;height:number}>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){bitmap.close();reject(new DOMException('Cancelado','AbortError'));return;}
  let worker:Worker;try{worker=new Worker(new URL('./lib/person-segmentation-worker.ts',import.meta.url),{type:'module'});}catch(error){bitmap.close();reject(error);return;}
  let settled=false;const done=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn();};
  const abort=()=>done(()=>reject(new DOMException('Cancelado','AbortError'))),timer=setTimeout(()=>done(()=>reject(new Error('El análisis de persona tardó demasiado.'))),90000);
  signal.addEventListener('abort',abort,{once:true});worker.onerror=()=>done(()=>reject(new Error('No se pudo iniciar el análisis local de persona en este navegador.')));worker.onmessageerror=()=>done(()=>reject(new Error('El resultado del análisis no se pudo leer.')));
  worker.onmessage=(event:MessageEvent<{buffer?:ArrayBuffer;width?:number;height?:number;error?:string}>)=>done(()=>{const {buffer,width,height,error}=event.data;if(error){reject(new Error(error));return;}if(!(buffer instanceof ArrayBuffer)||!Number.isInteger(width)||!Number.isInteger(height)||!width||!height||width<1||height<1||width*height>MAX_BACKGROUND_PIXELS||buffer.byteLength!==width*height*4){reject(new Error('La máscara de persona no es válida.'));return;}resolve({buffer,width,height});});
  try{worker.postMessage({bitmap},[bitmap]);}catch(error){bitmap.close();done(()=>reject(error));}
 });
}

export function PersonSegmentationPanel({clip,asset,project,blob,disabled,getRevision,onApply}:{clip:Clip;asset?:Asset;project:Project;blob?:Blob;disabled:boolean;getRevision:()=>number;onApply:(base:Project,revision:number,clipId:string,blob:Blob,width:number,height:number,signal:AbortSignal)=>Promise<void>}){
 const [preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');const controller=useRef<AbortController|null>(null);
 useEffect(()=>{controller.current?.abort();setPreview(null);setError('');return()=>controller.current?.abort();},[project,clip.id,blob]);
 useEffect(()=>{if(disabled)controller.current?.abort();},[disabled]);
 useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview.url);},[preview]);
 const run=async()=>{if(!blob||busy||disabled)return;const c=new AbortController(),revision=getRevision();controller.current=c;setBusy(true);setPreview(null);setError('');let bitmap:ImageBitmap|undefined;try{
  if(!asset||!Number.isInteger(asset.width)||!Number.isInteger(asset.height)||!asset.width||!asset.height||asset.width<1||asset.height<1||asset.width*asset.height>MAX_BACKGROUND_PIXELS||blob.size>20*1024*1024||!['image/png','image/jpeg'].includes(blob.type))throw new Error('Usa PNG o JPG de hasta 4 megapíxeles y 20 MiB, con dimensiones conocidas.');
  const header=await withDeadline(()=>backgroundImageSize(blob),c.signal,15000,'La lectura de la imagen');if(!((header.width===asset.width&&header.height===asset.height)||(header.height===asset.width&&header.width===asset.height)))throw new Error('Las dimensiones de la imagen no coinciden con el proyecto.');
  bitmap=await decodeImage(blob,c.signal);if(bitmap.width!==asset.width||bitmap.height!==asset.height)throw new Error('Las dimensiones de la imagen no coinciden con el proyecto.');
  const result=await segment(bitmap,c.signal);bitmap=undefined;if(c.signal.aborted)throw new DOMException('Cancelado','AbortError');if(result.width!==asset.width||result.height!==asset.height)throw new Error('La máscara no coincide con la imagen.');
  const canvas=document.createElement('canvas');canvas.width=result.width;canvas.height=result.height;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo crear la imagen.');ctx.putImageData(new ImageData(new Uint8ClampedArray(result.buffer),result.width,result.height),0,0);
  const png=await withDeadline(()=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('No se pudo crear el PNG.')),'image/png')),c.signal,15000,'La creación del PNG');if(c.signal.aborted)throw new DOMException('Cancelado','AbortError');if(getRevision()!==revision)throw new Error('El proyecto cambió; vuelve a preparar la imagen.');setPreview({base:project,revision,blob:png,url:URL.createObjectURL(png),width:result.width,height:result.height});
 }catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'No se pudo analizar la imagen.');}finally{bitmap?.close();if(controller.current===c){controller.current=null;setBusy(false);}}};
 const apply=async()=>{if(!preview||preview.base!==project||busy||disabled)return;const c=new AbortController();controller.current=c;setBusy(true);setError('');try{await onApply(preview.base,preview.revision,clip.id,preview.blob,preview.width,preview.height,c.signal);}catch(e){if(!c.signal.aborted)setError(e instanceof Error?e.message:'No se pudo guardar la imagen.');}finally{if(controller.current===c){controller.current=null;setBusy(false);}}};
 const current=preview?.base===project&&preview.revision===getRevision()?preview:null;
 return <section className="inspector-section background-panel person-panel" aria-label="Separar persona con IA"><details><summary>Separar persona con IA (experimental)</summary><p>Analiza la imagen localmente para estimar una máscara de personas. Puede fallar con objetos, personas lejanas, detalles finos o fondos complejos; revisa el resultado. No sirve para identificar personas.</p><p>PNG o JPG de hasta 4 megapíxeles y 20 MiB. Requiere WebGL en un worker incluso cuando el modelo usa CPU. El modelo y el motor se incluyen con la aplicación; preparar el modo sin conexión descarga aproximadamente 16 MB adicionales sin comprimir. La imagen no se envía a terceros.</p><p><a href={`${import.meta.env.BASE_URL}third-party/mediapipe/LICENSE`} target="_blank" rel="noreferrer">Licencia Apache 2.0</a> · <a href={`${import.meta.env.BASE_URL}third-party/mediapipe/MODEL-ATTRIBUTION.txt`} target="_blank" rel="noreferrer">Modelo y modificaciones</a> · <a href={`${import.meta.env.BASE_URL}third-party/mediapipe/NOTICE`} target="_blank" rel="noreferrer">Atribuciones del motor</a></p><button type="button" disabled={disabled||!blob||busy} onClick={()=>void run()}>Analizar persona localmente</button>{busy&&<button type="button" onClick={()=>controller.current?.abort()}>Cancelar análisis de persona</button>}{!blob&&<p>Vuelve a vincular la imagen para analizarla.</p>}{error&&<p role="alert">{error}</p>}{current&&<div><p>Vista previa estimada: comprueba bordes y transparencia antes de aplicar.</p><img className="background-result" src={current.url} alt="Vista previa de persona separada"/><button type="button" disabled={disabled||busy} onClick={()=>void apply()}>Aplicar separación de persona</button></div>}</details></section>;
}
