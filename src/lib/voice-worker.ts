import {configureWasm,initWhisper} from '@fugood/node-whisper-wasm';
import wasmUrl from '@fugood/node-whisper-wasm/wasm/whisper-node.wasm?url';
import runtimeUrl from '@fugood/node-whisper-wasm/wasm/whisper-node.js?url';
import {fingerprint} from './fingerprint';

// Modelo conocido, aportado por el usuario; no se descarga ni se almacena.
const MODEL_SIZE=59_707_625;
const MODEL_SHA256='422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898';
self.onmessage=async(event:MessageEvent<{model:Blob;samples:Float32Array}>)=>{
 let context:Awaited<ReturnType<typeof initWhisper>>|undefined,url:string|undefined;
 try{
  const {model,samples}=event.data;
  if(!(model instanceof Blob)||model.size!==MODEL_SIZE)throw new Error('El modelo no tiene el tamaño esperado de Whisper base q5_1.');
  if(!(samples instanceof Float32Array)||samples.length<1600||samples.length>240000)throw new Error('Audio fuera de los límites admitidos.');
  self.postMessage({status:'Verificando el modelo local…'});
  if(await fingerprint(model)!==MODEL_SHA256)throw new Error('El modelo no coincide con la huella conocida de Whisper base q5_1.');
  configureWasm({worker:false,threads:false,jsPath:runtimeUrl,wasmPath:wasmUrl});
  url=URL.createObjectURL(model);self.postMessage({status:'Cargando el modelo en memoria…'});
  context=await initWhisper({filePath:url,useGpu:false,cacheModel:false,maxModelBytes:MODEL_SIZE,worker:false});
  self.postMessage({status:'Transcribiendo en este dispositivo…'});
  const result=await context.transcribeData(samples,{language:'es',maxThreads:1,audioCtx:'auto',maxTokens:128,temperature:0}).promise;
  if(result.isAborted)throw new Error('Transcripción cancelada.');
  if(typeof result.result!=='string')throw new Error('El modelo devolvió una respuesta no válida.');
  self.postMessage({text:result.result.trim().slice(0,2000)});
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'No se pudo transcribir.'});}
 finally{try{await context?.release();}catch{/* El worker se terminará igualmente. */}if(url)URL.revokeObjectURL(url);}
};
