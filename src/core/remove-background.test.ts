import {describe,it,expect} from 'vitest';
import {removeConnectedBackground} from './remove-background';
const image=(colors:number[][])=>new Uint8ClampedArray(colors.flat());
const white=[255,255,255,255],black=[0,0,0,255],almost=[250,252,255,255],clear=[255,255,255,0];
describe('quitar fondo de color conectado',()=>{
 it('quita el fondo desde el punto elegido sin tocar el objeto ni el original',()=>{const src=image([white,white,white,white,black,white,white,white,white]),before=Array.from(src);const r=removeConnectedBackground(src,3,3,0,0,0);expect(r.removed).toBe(8);expect(r.pixels[4*4+3]).toBe(255);expect(r.pixels[3]).toBe(0);expect(Array.from(src)).toEqual(before);});
 it('no borra islas del mismo color separadas por el objeto',()=>{const src=image([white,black,white]);const r=removeConnectedBackground(src,3,1,0,0,0);expect(r.removed).toBe(1);expect(r.pixels[11]).toBe(255);});
 it('tolera colores cercanos según el ajuste',()=>{const src=image([white,almost]);expect(removeConnectedBackground(src,2,1,0,0,0).removed).toBe(1);expect(removeConnectedBackground(src,2,1,0,0,2).removed).toBe(2);});
 it('rechaza zonas transparentes y entradas inválidas',()=>{expect(()=>removeConnectedBackground(image([clear]),1,1,0,0,10)).toThrow('transparente');for(const args of [[0,1,0,0,0],[1,1,-1,0,0],[1,1,0,0,NaN],[1,1,0,0,101],[2001,2000,0,0,0]])expect(()=>removeConnectedBackground(image([white]),...args as [number,number,number,number,number])).toThrow();});
 it('admite un píxel y el máximo de tolerancia',()=>expect(removeConnectedBackground(image([black]),1,1,0,0,100).removed).toBe(1));
});
