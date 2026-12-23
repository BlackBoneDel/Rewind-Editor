/** Borra únicamente la región del color conectado al punto elegido, sin modificar RGB ni el original. */
export const MAX_BACKGROUND_PIXELS=4_000_000;
export function removeConnectedBackground(data:Uint8ClampedArray,width:number,height:number,x:number,y:number,tolerance:number):{pixels:Uint8ClampedArray;removed:number} {
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>MAX_BACKGROUND_PIXELS||data.length!==width*height*4||!Number.isInteger(x)||!Number.isInteger(y)||x<0||x>=width||y<0||y>=height||!Number.isFinite(tolerance)||tolerance<0||tolerance>100)throw new Error('Imagen o parámetros inválidos para quitar el fondo.');
 const pixels=new Uint8ClampedArray(data),seed=y*width+x,offset=seed*4;
 if(pixels[offset+3]===0)throw new Error('El punto elegido ya es transparente; selecciona una zona de fondo.');
 const r=pixels[offset],g=pixels[offset+1],b=pixels[offset+2],limit=(tolerance*255/100)**2*3,queue=new Int32Array(width*height);let read=0,write=0,removed=0;
 const offer=(i:number)=>{const k=i*4;if(pixels[k+3]===0)return;const dr=pixels[k]-r,dg=pixels[k+1]-g,db=pixels[k+2]-b;if(dr*dr+dg*dg+db*db>limit)return;pixels[k+3]=0;queue[write++]=i;removed++;};
 offer(seed);
 while(read<write){const pos=queue[read++],column=pos%width;if(column>0)offer(pos-1);if(column<width-1)offer(pos+1);if(pos>=width)offer(pos-width);if(pos+width<width*height)offer(pos+width);}
 return {pixels,removed};
}
