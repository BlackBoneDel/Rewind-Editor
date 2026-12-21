/** Vista ligera temporal y descartable; no participa en guardado ni exportación. */
export function createImageProxy(blob:Blob,signal:AbortSignal,timeout=30_000):Promise<Blob>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return;}
  let worker:Worker;
  try{worker=new Worker(new URL('./image-proxy-worker.ts',import.meta.url),{type:'module'});}catch{reject(new Error('Este navegador no permite iniciar el worker de vista ligera.'));return;}
  let settled=false;
  const finish=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn();};
  const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError')));
  const timer=setTimeout(()=>finish(()=>reject(new Error('La vista ligera tardó demasiado.'))),timeout);
  signal.addEventListener('abort',abort,{once:true});
  worker.onerror=()=>finish(()=>reject(new Error('No se pudo crear la vista ligera en este navegador.')));
  worker.onmessageerror=()=>finish(()=>reject(new Error('No se pudo leer la vista ligera.')));
  worker.onmessage=(event:MessageEvent<{blob?:unknown;width?:unknown;height?:unknown;error?:unknown}>)=>finish(()=>{
   const data=event.data;
   if(typeof data?.error==='string'){reject(new Error(data.error));return;}
   if(!(data?.blob instanceof Blob)||data.blob.type!=='image/png'||data.blob.size<=0||data.blob.size>8*1024*1024||!Number.isInteger(data.width)||!Number.isInteger(data.height)||Number(data.width)<=0||Number(data.height)<=0||Number(data.width)>1024||Number(data.height)>1024){reject(new Error('La vista ligera recibida no es válida.'));return;}
   resolve(data.blob);
  });
  try{worker.postMessage(blob);}catch{finish(()=>reject(new Error('No se pudo enviar la imagen al worker.')));}
 });
}
