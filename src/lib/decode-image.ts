/** Si la decodificación termina después de cancelar, aún se libera el bitmap. */
export function decodeImage(blob:Blob,signal:AbortSignal):Promise<ImageBitmap> {
 return new Promise((resolve,reject)=>{if(signal.aborted){reject(new DOMException('Cancelado','AbortError'));return;}let settled=false;
  const finish=(fn:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal.removeEventListener('abort',abort);fn();};
  const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError'))),timer=setTimeout(()=>finish(()=>reject(new Error('La imagen tardó demasiado en decodificarse.'))),15000);signal.addEventListener('abort',abort,{once:true});
  Promise.resolve().then(()=>{if(settled)throw new DOMException('Cancelado','AbortError');return createImageBitmap(blob);}).then(bitmap=>{if(settled)bitmap.close();else finish(()=>resolve(bitmap));},error=>finish(()=>reject(error)));
 });
}
