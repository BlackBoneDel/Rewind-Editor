/** Un proxy local y temporal de vídeo silencioso; nunca sustituye la fuente al exportar. */
export const MAX_VIDEO_PROXY_SOURCE=20*1024*1024;
export const MAX_VIDEO_PROXY_OUTPUT=8*1024*1024;
export const MAX_VIDEO_PROXY_SECONDS=10;
export function createVideoProxy(blob:Blob,signal:AbortSignal,timeout=120_000):Promise<Blob>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return;}
  if(!blob.size||blob.size>MAX_VIDEO_PROXY_SOURCE||!blob.type.startsWith('video/')){reject(new Error('El vídeo debe ocupar entre 1 byte y 20 MiB.'));return;}
  let worker:Worker;try{worker=new Worker(new URL('./video-proxy-worker.ts',import.meta.url),{type:'module'});}catch{reject(new Error('No se pudo iniciar el worker de vídeo.'));return;}
  let settled=false;const finish=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn();};
  const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError')));const timer=setTimeout(()=>finish(()=>reject(new Error('La vista ligera de vídeo tardó demasiado.'))),timeout);signal.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>finish(()=>reject(new Error('No se pudo procesar el vídeo en segundo plano.')));worker.onmessageerror=()=>finish(()=>reject(new Error('No se pudo leer la vista ligera.')));
  worker.onmessage=(event:MessageEvent<{blob?:unknown;error?:unknown}>)=>finish(()=>{const data=event.data;if(typeof data?.error==='string'){reject(new Error(data.error));return;}if(!(data?.blob instanceof Blob)||data.blob.type!=='video/webm'||!data.blob.size||data.blob.size>MAX_VIDEO_PROXY_OUTPUT){reject(new Error('El vídeo ligero no es válido.'));return;}resolve(data.blob);});
  try{worker.postMessage(blob);}catch{finish(()=>reject(new Error('No se pudo enviar el vídeo al worker.')));}
 });
}
