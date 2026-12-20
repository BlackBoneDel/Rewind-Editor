import {describe,expect,it} from 'vitest';
import {applyPersonMask} from './person-mask';
describe('máscara de persona',()=>{
 it('multiplica la transparencia previa sin modificar los colores',()=>{const rgba=new Uint8ClampedArray([10,20,30,255,40,50,60,128,70,80,90,0]);expect([...applyPersonMask(rgba,new Float32Array([1,.5,0]))]).toEqual([10,20,30,255,40,50,60,64,70,80,90,0]);});
 it.each([NaN,Infinity,-.01,1.01])('rechaza confianza inválida %s sin modificar la imagen',bad=>{const rgba=new Uint8ClampedArray([1,2,3,255,4,5,6,255]);expect(()=>applyPersonMask(rgba,new Float32Array([.5,bad]))).toThrow('inválidos');expect([...rgba]).toEqual([1,2,3,255,4,5,6,255]);});
 it('rechaza dimensiones incompatibles y máscaras vacías',()=>{expect(()=>applyPersonMask(new Uint8ClampedArray(4),new Float32Array(0))).toThrow();expect(()=>applyPersonMask(new Uint8ClampedArray(4),new Float32Array(2))).toThrow();});
 it('limita el tamaño de la máscara',()=>{expect(()=>applyPersonMask(new Uint8ClampedArray(0),new Float32Array(4_000_001))).toThrow();});
});
