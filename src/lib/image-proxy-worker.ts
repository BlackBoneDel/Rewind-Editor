import {backgroundImageSize} from './background-image-size';
import {MAX_BACKGROUND_PIXELS} from '../core/remove-background';

// Worker de un solo uso. El original no se escribe ni se modifica.
self.onmessage=async(event:MessageEvent<Blob>)=>{
 let bitmap:ImageBitmap|undefined;
 try{
  const blob=event.data;
  if(!(blob instanceof Blob)||!/^image\/(png|jpeg)$/i.test(blob.type))throw new Error('Solo se admiten imágenes PNG o JPG locales.');
  const source=await backgroundImageSize(blob);
  if(Math.max(source.width,source.height)<=1024)throw new Error('La imagen ya tiene 1024 píxeles o menos; no necesita vista ligera.');
  if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap!=='function')throw new Error('Este navegador no permite crear una vista ligera en segundo plano.');
  bitmap=await createImageBitmap(blob);
  if(!bitmap.width||!bitmap.height||bitmap.width*bitmap.height>MAX_BACKGROUND_PIXELS)throw new Error('Las dimensiones decodificadas de la imagen no son válidas.');
  const factor=Math.min(1,1024/Math.max(bitmap.width,bitmap.height)),width=Math.max(1,Math.round(bitmap.width*factor)),height=Math.max(1,Math.round(bitmap.height*factor));
  const canvas=new OffscreenCanvas(width,height),ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo crear el lienzo para la vista ligera.');
  ctx.drawImage(bitmap,0,0,width,height);const result=await canvas.convertToBlob({type:'image/png'});
  if(result.type!=='image/png'||!result.size||result.size>8*1024*1024)throw new Error('La vista ligera resultante no es válida o es demasiado grande.');
  self.postMessage({blob:result,width,height});
 }catch(error){self.postMessage({error:error instanceof Error?error.message:'No se pudo crear la vista ligera.'});}
 finally{bitmap?.close();}
};
