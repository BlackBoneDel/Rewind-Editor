import {ALL_FORMATS,BlobSource,Conversion,EncodedPacketSink,Input,Output,QUALITY_LOW,StreamTarget,WebMOutputFormat} from 'mediabunny';
import {MAX_VIDEO_PROXY_OUTPUT,MAX_VIDEO_PROXY_SECONDS,MAX_VIDEO_PROXY_SOURCE} from './video-proxy';
import {ProxyAudioPacketGuard} from './video-proxy-audio';

// El worker se termina al cancelar o llegar al plazo, incluso con códecs bloqueados.
// Nunca se descarta una pista de audio: se rechazan fuentes fuera del alcance probado.
self.onmessage=async(event:MessageEvent<Blob>)=>{
 let input:Input|undefined,check:Input|undefined;
 try{
  const blob=event.data;if(!(blob instanceof Blob)||!blob.type.startsWith('video/')||!blob.size||blob.size>MAX_VIDEO_PROXY_SOURCE)throw new Error('Vídeo de entrada no válido o mayor de 20 MiB.');
  input=new Input({source:new BlobSource(blob),formats:ALL_FORMATS});
  const [track,audio]=await Promise.all([input.getPrimaryVideoTrack(),input.getAudioTracks()]);if(!track||audio.length>1)throw new Error('Se requiere vídeo y como máximo una pista de audio.');
  const [start,duration,width,height,hdr,transparent]=await Promise.all([track.getFirstTimestampOrNull(),track.computeDuration(),track.getDisplayWidth(),track.getDisplayHeight(),track.hasHighDynamicRange(),track.canBeTransparent()]);
  if(hdr||transparent)throw new Error('No se admiten vídeos HDR o con posible transparencia.');
  if(audio.length){const [audioStart,audioEnd,channels,rate]=await Promise.all([audio[0].getFirstTimestampOrNull(),audio[0].computeDuration(),audio[0].getNumberOfChannels(),audio[0].getSampleRate()]);if(audioStart===null||!Number.isFinite(audioStart)||!Number.isFinite(audioEnd)||audioStart<-.05||audioStart>.01||Math.abs(audioEnd-duration)>.1||!Number.isInteger(channels)||channels<1||channels>2||!Number.isFinite(rate)||rate<8000||rate>96000)throw new Error('El audio debe ser mono o estéreo y con inicio y duración similares al vídeo.');}
  if(start===null||!Number.isFinite(start)||Math.abs(start)>0.001||!Number.isFinite(duration)||duration<=0||duration>MAX_VIDEO_PROXY_SECONDS)throw new Error(`Se requiere un vídeo de hasta ${MAX_VIDEO_PROXY_SECONDS} segundos que empiece en cero.`);
  if(!width||!height||width>4096||height>4096||width*height>8_294_400||Math.max(width,height)<=640)throw new Error('Se admiten imágenes de vídeo mayores de 640 píxeles y hasta 8,3 megapíxeles y 4096 píxeles por lado.');
  if(audio.length){const guard=new ProxyAudioPacketGuard();for await(const packet of new EncodedPacketSink(audio[0]).packets(undefined,undefined,{metadataOnly:true})){guard.add(packet);}guard.finish();}
  const factor=640/Math.max(width,height),w=Math.max(2,Math.round(width*factor/2)*2),h=Math.max(2,Math.round(height*factor/2)*2);
  const bytes=new Uint8Array(MAX_VIDEO_PROXY_OUTPUT);let length=0,frames=0;
  const target=new StreamTarget(new WritableStream({write(chunk){const end=chunk.position+chunk.data.byteLength;if(!Number.isSafeInteger(end)||chunk.position<0||end>bytes.length)throw new Error('La vista ligera supera 8 MiB.');bytes.set(chunk.data,chunk.position);length=Math.max(length,end);}}));
  const output=new Output({format:new WebMOutputFormat(),target});
  const conversion=await Conversion.init({input,output,tracks:'primary',copy:false,tags:{},showWarnings:false,video:{width:w,height:h,fit:'contain',codec:'vp8',quality:QUALITY_LOW,allowTransformationMetadata:false,process:sample=>{if(++frames>600)throw new Error('El vídeo supera el límite de 600 fotogramas.');return sample;}},audio:audio.length?{codec:'opus',quality:QUALITY_LOW}:{discard:true},trim:{start:0,end:duration}});
  if(!conversion.isValid||!conversion.utilizedTracks.includes(track)||(audio.length&&!conversion.utilizedTracks.includes(audio[0])))throw new Error('Este navegador no puede convertir el vídeo o su audio a VP8/Opus.');
  await conversion.execute();if(!frames||!length)throw new Error('El vídeo ligero está vacío.');
  const result=new Blob([bytes.slice(0,length)],{type:'video/webm'});check=new Input({source:new BlobSource(result),formats:ALL_FORMATS});const converted=await check.getPrimaryVideoTrack();if(!converted)throw new Error('El vídeo ligero no contiene pista de vídeo.');
  const [actualStart,actualEnd,actualWidth,actualHeight]=await Promise.all([converted.getFirstTimestampOrNull(),converted.computeDuration(),converted.getDisplayWidth(),converted.getDisplayHeight()]);
  if(actualStart===null||!Number.isFinite(actualStart)||!Number.isFinite(actualEnd)||Math.abs(actualStart)>0.01||Math.abs(actualEnd-duration)>0.1||actualWidth!==w||actualHeight!==h)throw new Error('La duración o dimensiones del vídeo ligero no coinciden.');
  const convertedAudio=await check.getAudioTracks();if(convertedAudio.length!==audio.length)throw new Error('El vídeo ligero no conserva la pista de audio.');
  if(convertedAudio.length){const [audioStart,audioEnd,channels,originalChannels]=await Promise.all([convertedAudio[0].getFirstTimestampOrNull(),convertedAudio[0].computeDuration(),convertedAudio[0].getNumberOfChannels(),audio[0].getNumberOfChannels()]);if(channels!==originalChannels||audioStart===null||!Number.isFinite(audioStart)||!Number.isFinite(audioEnd)||audioStart<-.05||audioStart>.01||Math.abs(audioEnd-duration)>.1)throw new Error('El tiempo del audio ligero no coincide.');}
  self.postMessage({blob:result});
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'No se pudo crear el vídeo ligero.'});}
 finally{check?.dispose();input?.dispose();}
};
