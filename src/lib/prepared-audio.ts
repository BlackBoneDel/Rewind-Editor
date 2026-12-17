import type {Asset} from '../core/project';
import {withDeadline} from './deadline';

export interface PreparedBlock {readonly buffer:AudioBuffer;readonly timestamp:number;readonly duration:number}
export interface PreparedAudio {readonly blocks:readonly PreparedBlock[];readonly bytes:number}
export const MAX_PREPARED_BYTES=2*1024*1024;
export const MAX_PREPARED_SECONDS=10;
export const MAX_PREPARED_BLOCKS=256;
type Loader=(blob:Blob,signal:AbortSignal)=>Promise<PreparedAudio|null>;
const load:Loader=async(blob,signal)=>{const {preparePcmWave}=await import('./prepare-pcm');if(signal.aborted)return null;return preparePcmWave(blob,signal);};

/** El MIME y los metadatos son solo un filtro; el decodificador verifica el contenido real. */
export function eligibleForPreparation(asset:Pick<Asset,'kind'|'mime'|'duration'|'size'>,blob:Blob):boolean {
 return asset.kind==='audio' && /^audio\/(?:wav|wave|x-wav|vnd\.wave)$/i.test(asset.mime) && Number.isFinite(asset.duration) && asset.duration>0 && asset.duration<=MAX_PREPARED_SECONDS && asset.size===blob.size && blob.size>0 && blob.size<=MAX_PREPARED_BYTES;
}

/** Una sola entrada en memoria; Blob inmutable exacto, sin guardar ni subir derivados. */
export class PreparedAudioCache {
 private entry:{blob:Blob;audio:PreparedAudio}|null=null;
 private active:{blob:Blob;controller:AbortController}|null=null;
 private queue:Promise<void>=Promise.resolve();
 private inFlight:Promise<unknown>|null=null;
 constructor(private readonly loader:Loader=load){}
 async prepare(asset:Pick<Asset,'kind'|'mime'|'duration'|'size'>,blob:Blob):Promise<'ready'|'skipped'|'cancelled'|'failed'> {
  if(!eligibleForPreparation(asset,blob))return 'skipped';
  if(this.entry?.blob===blob)return 'ready';
  this.cancel();this.entry=null;const controller=new AbortController();this.active={blob,controller};
  let result:'ready'|'cancelled'|'failed'='cancelled';
  const job=this.queue.catch(()=>{}).then(async()=>{
   if(controller.signal.aborted)return;
   // Ceder el hilo antes de preparar para no bloquear el clic de inserción.
   await new Promise<void>(resolve=>setTimeout(resolve,150));if(controller.signal.aborted)return;
   // Si un decodificador no termina tras abortarlo, no iniciar otro en paralelo.
   if(this.inFlight){result='failed';return;}
   let timedOut=false;const timer=setTimeout(()=>{timedOut=true;controller.abort();},15_000);
   try{const audio=await withDeadline(()=>{const task=Promise.resolve().then(()=>this.loader(blob,controller.signal));this.inFlight=task;void task.then(()=>{if(this.inFlight===task)this.inFlight=null;},()=>{if(this.inFlight===task)this.inFlight=null;});return task;},controller.signal,15_000,'La preparación de audio');if(controller.signal.aborted){if(timedOut)result='failed';return;}
    if(!audio || !Number.isSafeInteger(audio.bytes)||audio.bytes<=0||audio.bytes>MAX_PREPARED_BYTES||!audio.blocks.length||audio.blocks.length>MAX_PREPARED_BLOCKS){result='failed';return;}
    this.entry={blob,audio};result='ready';
   }catch{if(!controller.signal.aborted||timedOut)result='failed';controller.abort();}finally{clearTimeout(timer);}
  }).finally(()=>{if(this.active?.controller===controller)this.active=null;});
  this.queue=job;await job;return result;
 }
 cancel():void{this.active?.controller.abort();this.active=null;}
 clear():void{this.cancel();this.entry=null;}
 forget(blob:Blob):boolean{const affected=this.active?.blob===blob||this.entry?.blob===blob;if(this.active?.blob===blob)this.cancel();if(this.entry?.blob===blob)this.entry=null;return affected;}
 has(blob:Blob):boolean{return this.entry?.blob===blob;}
 snapshot():ReadonlyMap<Blob,PreparedAudio>{return this.entry?new Map([[this.entry.blob,this.entry.audio]]):new Map();}
}

/** Conserva el bloque inmediatamente anterior al corte, igual que AudioBufferSink.buffers. */
export async function* preparedAudioRange(audio:PreparedAudio,start:number,end:number):AsyncGenerator<PreparedBlock,void,unknown>{
 const blocks=audio.blocks;let low=0,high=blocks.length;
 while(low<high){const mid=(low+high)>>>1;if(blocks[mid].timestamp<=start)low=mid+1;else high=mid;}
 for(let i=Math.max(0,low-1);i<blocks.length;i++){const block=blocks[i];if(block.timestamp>=end)break;yield block;}
}
