import {MAX_SCENE_RESULTS,MAX_SCENE_SECONDS,MAX_SCENE_SOURCE,SCENE_THRESHOLD,type SceneCandidate} from '../core/scene-changes';

/** Solo lee el vídeo seleccionado. Termina el worker también si falla o excede el plazo. */
export function analyzeVideoScenes(blob:Blob,offset:number,duration:number,signal:AbortSignal):Promise<SceneCandidate[]>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return;}
  if(!blob.size||blob.size>MAX_SCENE_SOURCE||!blob.type.startsWith('video/')||!Number.isFinite(offset)||offset<0||!Number.isFinite(duration)||duration<1||duration>MAX_SCENE_SECONDS){reject(new Error('Selecciona un clip de vídeo de 1 a 60 segundos y hasta 20 MiB.'));return;}
  let worker:Worker;try{worker=new Worker(new URL('./scene-analysis-worker.ts',import.meta.url),{type:'module'});}catch{reject(new Error('No se pudo iniciar el análisis visual.'));return;}
  let done=false;const finish=(fn:()=>void)=>{if(done)return;done=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn();};
  const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError'))),timer=setTimeout(()=>finish(()=>reject(new Error('El análisis visual tardó demasiado.'))),120_000);
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}
  worker.onerror=()=>finish(()=>reject(new Error('Falló el análisis visual en segundo plano.')));worker.onmessageerror=()=>finish(()=>reject(new Error('No se pudo leer el resultado visual.')));
  worker.onmessage=(event:MessageEvent<{candidates?:unknown;error?:unknown}>)=>finish(()=>{
   const data=event.data;if(typeof data?.error==='string'){reject(new Error(data.error.slice(0,300)));return;}
   if(!Array.isArray(data?.candidates)||data.candidates.length>MAX_SCENE_RESULTS){reject(new Error('El resultado visual no es válido.'));return;}
   let previous=0;const result:SceneCandidate[]=[];
   for(const candidate of data.candidates){if(!candidate||typeof candidate!=='object'||!Number.isFinite(candidate.time)||candidate.time<=previous||candidate.time>=duration||!Number.isFinite(candidate.score)||candidate.score<SCENE_THRESHOLD||candidate.score>1){reject(new Error('El resultado visual no es válido.'));return;}previous=candidate.time;result.push({time:candidate.time,score:candidate.score});}
   resolve(result);
  });
  try{worker.postMessage({blob,offset,duration});}catch{finish(()=>reject(new Error('No se pudo enviar el vídeo para analizarlo.')));}
 });
}
