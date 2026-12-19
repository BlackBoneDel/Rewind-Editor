import {describe,it,expect} from 'vitest';
import {gestureTextWidth,stepTextWidth} from './width-gesture';
const zero={x:0,y:0};
describe('ancho centrado del texto',()=>{
 it('ajusta ambos lados, respetando el zoom y la escala',()=>{expect(gestureTextWidth(50,400,1,0,zero,{x:20,y:0})).toBe(60);expect(gestureTextWidth(50,400,2,0,zero,{x:20,y:0})).toBe(55);});
 it('proyecta el movimiento sobre el eje rotado',()=>{expect(gestureTextWidth(50,400,1,90,zero,{x:0,y:20})).toBe(60);expect(gestureTextWidth(50,400,1,90,zero,{x:20,y:0})).toBe(50);});
 it('limita y rechaza valores inválidos',()=>{expect(gestureTextWidth(95,400,1,0,zero,{x:200,y:0})).toBe(100);expect(gestureTextWidth(20,400,1,0,zero,{x:-200,y:0})).toBe(10);expect(gestureTextWidth(50,0,1,0,zero,zero)).toBeNull();expect(gestureTextWidth(50,400,1,NaN,zero,zero)).toBeNull();});
 it('admite pasos de teclado',()=>{expect(stepTextWidth(50,1)).toBe(51);expect(stepTextWidth(50,-1,true)).toBe(45);expect(stepTextWidth(100,1)).toBe(100);});
});
