import {describe,it,expect} from 'vitest';
import {backgroundImageSize} from './background-image-size';
const png=(w:number,h:number)=>{const b=new Uint8Array(24);b.set([137,80,78,71,13,10,26,10]);b.set([73,72,68,82],12);const v=new DataView(b.buffer);v.setUint32(16,w);v.setUint32(20,h);return new Blob([b]);};
const jpeg=(w:number,h:number)=>new Blob([new Uint8Array([255,216,255,224,0,4,0,0,255,192,0,8,8,h>>8,h&255,w>>8,w&255,1,255,217])]);
describe('dimensiones de imagen antes de decodificar',()=>{
 it('lee PNG y JPEG',async()=>{expect(await backgroundImageSize(png(120,90))).toEqual({width:120,height:90});expect(await backgroundImageSize(jpeg(300,200))).toEqual({width:300,height:200});});
 it('rechaza encabezados truncados y píxeles excesivos',async()=>{await expect(backgroundImageSize(png(2001,2000))).rejects.toThrow();await expect(backgroundImageSize(jpeg(4000,2000))).rejects.toThrow();await expect(backgroundImageSize(new Blob([new Uint8Array([255,216,255,192,0,30])]))).rejects.toThrow();await expect(backgroundImageSize(png(0,10))).rejects.toThrow();});
});
