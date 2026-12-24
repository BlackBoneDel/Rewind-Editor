import {readVoiceWav,MAX_VOICE_FILE_BYTES} from './voice-audio';
import {withDeadline} from './deadline';

/** No persiste datos. Cancelar o agotar el plazo termina el worker y su motor WASM. */
export async function transcribeVoice(model:Blob,audio:Blob,signal:AbortSignal,onStatus:(status:string)=>void):Promise<string>{
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 if(model.size!==59_707_625)throw new Error('Selecciona el modelo Whisper base q5_1 de 59.707.625 bytes.');
 if(!audio.size||audio.size>MAX_VOICE_FILE_BYTES)throw new Error('El WAV debe ocupar como máximo 512.000 bytes.');
 const bytes=await withDeadline(()=>audio.arrayBuffer(),signal,15_000,'La lectura del audio');
 const samples=readVoiceWav(bytes);if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 return new Promise<string>((resolve,reject)=>{
  let worker:Worker;try{worker=new Worker(new URL('./voice-worker.ts',import.meta.url),{type:'module'});}catch{reject(new Error('No se pudo iniciar la transcripción local.'));return;}
  let settled=false;const finish=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);worker.terminate();fn();};
  const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError')));
  const timer=setTimeout(()=>finish(()=>reject(new Error('La transcripción tardó demasiado.'))),180_000);
  signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}
  worker.onerror=()=>finish(()=>reject(new Error('Falló el motor local de voz.')));
  worker.onmessageerror=()=>finish(()=>reject(new Error('No se pudo leer la respuesta de voz.')));
  worker.onmessage=(event:MessageEvent<{status?:unknown;text?:unknown;error?:unknown}>)=>{
   if(settled)return;const data=event.data;if(typeof data?.status==='string'){onStatus(data.status.slice(0,120));return;}
   if(typeof data?.error==='string'){const message=data.error.slice(0,300);finish(()=>reject(new Error(message)));return;}
   if(typeof data?.text!=='string'||data.text.length>2000){finish(()=>reject(new Error('La transcripción no es válida.')));return;}
   const text=data.text;finish(()=>resolve(text));
  };
  try{worker.postMessage({model,samples},[samples.buffer]);}catch{finish(()=>reject(new Error('No se pudo enviar el audio al worker.')));}
 });
}
