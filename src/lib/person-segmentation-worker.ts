import {ImageSegmenter} from '@mediapipe/tasks-vision';
import wasmLoader from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url';
import wasmBinary from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url';
import modelUrl from '../assets/selfie-segmentation.tflite?url';
import {applyPersonMask} from '../core/person-mask';
import {allowedPersonAsset} from '../core/person-network';


// MediaPipe 1.3 intenta enviar telemetría al cerrar. El worker solo puede
// solicitar el modelo y el motor empaquetados; nunca debe usar la red externa.
const permitted=new Set([wasmLoader,wasmBinary,modelUrl].map(url=>new URL(url,self.location.href).href));
const originalFetch=globalThis.fetch.bind(globalThis);
globalThis.fetch=((input:RequestInfo|URL,init?:RequestInit)=>{
 const url=input instanceof Request?input.url:String(input),method=init?.method??(input instanceof Request?input.method:'GET');
 if(!allowedPersonAsset(url,method,self.location.href,permitted))return Promise.reject(new DOMException('Red no permitida en el análisis local.','SecurityError'));
 return originalFetch(input,init);
}) as typeof fetch;
const xhrOpen=XMLHttpRequest.prototype.open;
XMLHttpRequest.prototype.open=function(this:XMLHttpRequest,method:string,url:string|URL,async:boolean=true,user?:string|null,password?:string|null){
 if(!allowedPersonAsset(String(url),method,self.location.href,permitted))throw new DOMException('Red no permitida en el análisis local.','SecurityError');
 return xhrOpen.call(this,method,String(url),async,user??null,password??null);
} as typeof XMLHttpRequest.prototype.open;
// La biblioteca examinada no utiliza WebSocket, pero se bloquea como defensa adicional.
globalThis.WebSocket=class {constructor(){throw new DOMException('Red no permitida en el análisis local.','SecurityError');}} as unknown as typeof WebSocket;
if('EventSource' in globalThis)globalThis.EventSource=class {constructor(){throw new DOMException('Red no permitida en el análisis local.','SecurityError');}} as unknown as typeof EventSource;

self.onmessage=async(event:MessageEvent<{bitmap:ImageBitmap}>)=>{
 const bitmap=event.data.bitmap;let segmenter:ImageSegmenter|undefined;
 try{
  const width=bitmap.width,height=bitmap.height;
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>4_000_000)throw new Error('La imagen supera 4 megapíxeles.');
  const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw new Error('El navegador no permite procesar la imagen en un worker.');
  ctx.drawImage(bitmap,0,0);bitmap.close();
  segmenter=await ImageSegmenter.createFromOptions({wasmLoaderPath:wasmLoader,wasmBinaryPath:wasmBinary},{baseOptions:{modelAssetPath:modelUrl,delegate:'CPU'},runningMode:'IMAGE',outputConfidenceMasks:true});
  const result=segmenter.segment(canvas);
  try{
   const mask=result.confidenceMasks?.[0];if(!mask||mask.width!==width||mask.height!==height)throw new Error('La máscara no coincide con la imagen.');
   const image=ctx.getImageData(0,0,width,height),pixels=applyPersonMask(image.data,mask.getAsFloat32Array());
   self.postMessage({buffer:pixels.buffer,width,height},{transfer:[pixels.buffer]});
  }finally{result.close();}
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'No se pudo procesar la imagen.'});}
 finally{bitmap.close();try{segmenter?.close();}catch{/* la telemetría bloqueada no invalida la máscara */}}
};
