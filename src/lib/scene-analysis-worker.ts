import {ALL_FORMATS,BlobSource,CanvasSink,Input} from 'mediabunny';
import {MAX_SCENE_SECONDS,MAX_SCENE_SOURCE,SCENE_HEIGHT,SCENE_INTERVAL,SCENE_WIDTH,SceneChangeCollector} from '../core/scene-changes';

// Trabaja exclusivamente con el Blob enviado y termina al cancelar o al vencer el plazo.
self.onmessage=async(event:MessageEvent<{blob:Blob;offset:number;duration:number}>)=>{
 let input:Input|undefined;
 try{
  const {blob,offset,duration}=event.data;
  if(!(blob instanceof Blob)||!blob.size||blob.size>MAX_SCENE_SOURCE||!blob.type.startsWith('video/')||!Number.isFinite(offset)||offset<0||!Number.isFinite(duration)||duration<1||duration>MAX_SCENE_SECONDS)throw new Error('El vídeo o el intervalo no están dentro de los límites admitidos.');
  if(typeof OffscreenCanvas==='undefined')throw new Error('Este navegador no permite analizar vídeo en segundo plano.');
  input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});const track=await input.getPrimaryVideoTrack();if(!track||!await track.canDecode())throw new Error('Este navegador no puede decodificar el vídeo para analizarlo.');
  const [first,end,width,height]=await Promise.all([track.getFirstTimestampOrNull(),track.computeDuration(),track.getDisplayWidth(),track.getDisplayHeight()]);
  if(first===null||!Number.isFinite(first)||!Number.isFinite(end)||offset>=end||offset+duration>end+.1)throw new Error('El intervalo del clip no coincide con el vídeo.');
  if(!width||!height||width>4096||height>4096||width*height>8_294_400)throw new Error('El vídeo supera los límites de dimensiones admitidos.');
  const times=Array.from({length:Math.ceil(duration/SCENE_INTERVAL)},(_,i)=>Math.max(first,offset+i*SCENE_INTERVAL));
  const sink=new CanvasSink(track,{width:SCENE_WIDTH,height:SCENE_HEIGHT,fit:'fill',poolSize:2}),changes=new SceneChangeCollector();let i=0;
  for await(const frame of sink.canvasesAtTimestamps(times)){
   if(!frame||i>=times.length)throw new Error('Faltan fotogramas para completar el análisis.');
   const canvas=frame.canvas as OffscreenCanvas,context=canvas.getContext('2d');if(!context||canvas.width!==SCENE_WIDTH||canvas.height!==SCENE_HEIGHT)throw new Error('No se pudo leer el fotograma.');
   changes.add(i*SCENE_INTERVAL,context.getImageData(0,0,SCENE_WIDTH,SCENE_HEIGHT).data);i++;
  }
  if(i!==times.length)throw new Error('Faltan fotogramas para completar el análisis.');
  self.postMessage({candidates:changes.results()});
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'No se pudo analizar el vídeo.'});}
 finally{input?.dispose();}
};
