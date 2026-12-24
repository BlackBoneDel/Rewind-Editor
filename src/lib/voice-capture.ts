import {withDeadline} from './deadline';

const MAX_CAPTURE_BYTES=4*1024*1024;
const MAX_SECONDS=15;
const cancelled=()=>new DOMException('Cancelado','AbortError');
const stopTracks=(stream:MediaStream)=>{for(const track of stream.getTracks())track.stop();};

/** Convierte un buffer acotado a WAV PCM 16 kHz mono, temporal y sin metadatos. */
export function capturedAudioToWav(audio:Pick<AudioBuffer,'numberOfChannels'|'length'|'sampleRate'|'getChannelData'>):Blob{
 const {numberOfChannels:channels,length,sampleRate:rate}=audio;
 if(!Number.isInteger(channels)||channels<1||channels>2||!Number.isInteger(length)||length<1||!Number.isInteger(rate)||rate<8000||rate>96000||length>rate*16)throw new Error('La grabación tiene un formato o duración no admitidos.');
 const count=Math.min(240000,Math.floor(length*16000/rate));if(count<1600)throw new Error('La grabación es demasiado corta.');
 const input=Array.from({length:channels},(_,i)=>audio.getChannelData(i));if(input.some(channel=>channel.length<length))throw new Error('La grabación está incompleta.');
 const bytes=new ArrayBuffer(44+count*2),v=new DataView(bytes),tag=(p:number,s:string)=>[...s].forEach((c,i)=>v.setUint8(p+i,c.charCodeAt(0)));
 tag(0,'RIFF');v.setUint32(4,bytes.byteLength-8,true);tag(8,'WAVE');tag(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,16000,true);v.setUint32(28,32000,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,'data');v.setUint32(40,count*2,true);
 // Promedio ponderado por área: al reducir frecuencia filtra parcialmente altas frecuencias.
 for(let i=0;i<count;i++){
  const from=i*rate/16000,to=(i+1)*rate/16000;let value=0;
  for(let j=Math.floor(from);j<Math.ceil(to)&&j<length;j++){
   const weight=Math.min(j+1,to)-Math.max(j,from);let mixed=0;
   for(const channel of input){const sample=channel[j];if(!Number.isFinite(sample))throw new Error('La grabación contiene muestras inválidas.');mixed+=sample/channels;}
   value+=mixed*weight/(to-from);
  }
  value=Math.max(-1,Math.min(1,value));v.setInt16(44+i*2,value<0?Math.round(value*32768):Math.round(value*32767),true);
 }
 return new Blob([bytes],{type:'audio/wav'});
}

/** Pide permiso solo al invocarse. La cancelación también libera permisos concedidos tardíamente. */
export async function captureVoice(signal:AbortSignal,onRecording:(stop:()=>void)=>void,onStopped:()=>void=()=>{}):Promise<Blob>{
 if(signal.aborted)throw cancelled();
 if(!navigator.mediaDevices?.getUserMedia||typeof MediaRecorder==='undefined'||typeof AudioContext==='undefined')throw new Error('Este navegador no admite grabación local de voz.');
 let late=false,granted:MediaStream|undefined;
 const request=navigator.mediaDevices.getUserMedia({audio:true,video:false});
 request.then(stream=>{granted=stream;if(late)stopTracks(stream);},()=>{});
 let stream:MediaStream;
 try{stream=await withDeadline(()=>request,signal,30_000,'El permiso de micrófono');}
 catch(error){late=true;if(granted)stopTracks(granted);if(error instanceof DOMException&&error.name==='NotAllowedError')throw new Error('Permiso de micrófono denegado. Comprueba los permisos del navegador.');throw error;}
 if(signal.aborted){stopTracks(stream);throw cancelled();}
 let recorder:MediaRecorder;
 try{recorder=new MediaRecorder(stream);}catch{stopTracks(stream);throw new Error('No se pudo iniciar la grabadora del navegador.');}
 const blob=await new Promise<Blob>((resolve,reject)=>{
  let done=false,stopping=false,notified=false,size=0;const chunks:Blob[]=[];
  const notifyStop=()=>{if(!notified){notified=true;onStopped();}};
  const cleanup=()=>{clearTimeout(limit);clearTimeout(watchdog);signal.removeEventListener('abort',abort);recorder.ondataavailable=null;recorder.onerror=null;recorder.onstop=null;stopTracks(stream);};
  const finish=(callback:()=>void)=>{if(done)return;done=true;cleanup();callback();};
  const abort=()=>{try{if(recorder.state!=='inactive')recorder.stop();}catch{/* continuar limpieza */}finish(()=>reject(cancelled()));};
  const stop=()=>{if(done||stopping)return;stopping=true;try{if(recorder.state==='inactive')throw new Error();recorder.stop();stopTracks(stream);notifyStop();}catch{finish(()=>reject(new Error('No se pudo detener la grabación.')));}};
  const limit=setTimeout(stop,MAX_SECONDS*1000);
  const watchdog=setTimeout(()=>{try{if(recorder.state!=='inactive')recorder.stop();}catch{/* continuar limpieza */}finish(()=>reject(new Error('La grabadora tardó demasiado.')));},(MAX_SECONDS+5)*1000);
  signal.addEventListener('abort',abort,{once:true});
  recorder.ondataavailable=event=>{if(done||!event.data.size)return;size+=event.data.size;if(size>MAX_CAPTURE_BYTES){try{if(recorder.state!=='inactive')recorder.stop();}catch{/* continuar limpieza */}finish(()=>reject(new Error('La grabación supera el límite de memoria.')));return;}chunks.push(event.data);};
  recorder.onerror=()=>finish(()=>reject(new Error('Falló la grabadora del navegador.')));
  recorder.onstop=()=>{stopTracks(stream);notifyStop();finish(()=>size?resolve(new Blob(chunks,{type:recorder.mimeType||chunks[0]?.type})):reject(new Error('La grabación está vacía.')));};
  if(signal.aborted){abort();return;}
  try{recorder.start(250);onRecording(stop);}catch{finish(()=>reject(new Error('No se pudo iniciar la grabación.')));}
 });
 if(signal.aborted)throw cancelled();
 const context=new AudioContext();
 try{
  const bytes=await withDeadline(()=>blob.arrayBuffer(),signal,15_000,'La lectura de la grabación');
  const audio=await withDeadline(()=>context.decodeAudioData(bytes),signal,15_000,'La decodificación de la grabación');
  if(signal.aborted)throw cancelled();return capturedAudioToWav(audio);
 }finally{void context.close().catch(()=>{});}
}
