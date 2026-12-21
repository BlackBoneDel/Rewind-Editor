import {withDeadline} from './deadline';

export type ShapeKind='rectangle'|'circle'|'triangle'|'arrow';
const names:Record<ShapeKind,string>={rectangle:'rectangulo',circle:'circulo',triangle:'triangulo',arrow:'flecha'};
/** Genera una imagen transparente fija; no añade campos al formato del proyecto. */
export async function createShapeImage(kind:ShapeKind,color:string,signal:AbortSignal):Promise<File>{
 if(!Object.prototype.hasOwnProperty.call(names,kind)||!/^#[0-9a-f]{6}$/i.test(color))throw new Error('La forma o el color no son válidos.');
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d');if(!ctx)throw new Error('No se pudo crear el lienzo de la forma.');
 ctx.fillStyle=color;
 if(kind==='rectangle')ctx.fillRect(64,96,384,320);
 else {ctx.beginPath();if(kind==='circle')ctx.arc(256,256,192,0,Math.PI*2);else if(kind==='triangle'){ctx.moveTo(256,48);ctx.lineTo(464,432);ctx.lineTo(48,432);ctx.closePath();}else{ctx.moveTo(48,176);ctx.lineTo(288,176);ctx.lineTo(288,80);ctx.lineTo(464,256);ctx.lineTo(288,432);ctx.lineTo(288,336);ctx.lineTo(48,336);ctx.closePath();}ctx.fill();}
 const blob=await withDeadline(()=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error('No se pudo generar la imagen de la forma.')),'image/png')),signal,15000,'La creación de la forma');
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 if(blob.type!=='image/png'||!blob.size||blob.size>8*1024*1024)throw new Error('La imagen generada no es válida.');
 return new File([blob],`forma-${names[kind]}.png`,{type:'image/png'});
}
