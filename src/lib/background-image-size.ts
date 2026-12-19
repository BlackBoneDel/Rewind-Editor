import {MAX_BACKGROUND_PIXELS} from '../core/remove-background';
/** Lee dimensiones antes de decodificar, con una lectura acotada; no confía en los metadatos del proyecto. */
export async function backgroundImageSize(blob:Blob):Promise<{width:number;height:number}> {
 if(!blob.size||blob.size>20*1024*1024)throw new Error('La imagen supera el límite de 20 MiB.');
 const bytes=new Uint8Array(await blob.slice(0,Math.min(blob.size,2*1024*1024)).arrayBuffer());let width=0,height=0;
 if(bytes.length>=24&&[137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v)&&bytes[12]===73&&bytes[13]===72&&bytes[14]===68&&bytes[15]===82){const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);width=view.getUint32(16);height=view.getUint32(20);}
 else if(bytes[0]===255&&bytes[1]===216){let i=2;while(i+3<bytes.length){if(bytes[i++]!==255)break;while(i<bytes.length&&bytes[i]===255)i++;const marker=bytes[i++];if(marker===0xd9||marker===0xda)break;if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;if(i+1>=bytes.length)break;const len=bytes[i]*256+bytes[i+1];if(len<2||i+len>bytes.length)break;if((marker>=0xc0&&marker<=0xcf)&&![0xc4,0xc8,0xcc].includes(marker)){if(len<8)break;height=bytes[i+3]*256+bytes[i+4];width=bytes[i+5]*256+bytes[i+6];break;}i+=len;}}
 if(!width||!height||width*height>MAX_BACKGROUND_PIXELS)throw new Error('PNG o JPG inválido o mayor de 4 megapíxeles.');return {width,height};
}
