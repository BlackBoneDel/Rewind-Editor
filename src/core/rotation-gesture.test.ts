import {describe,expect,it} from 'vitest';
import {pointerAngle,rotationDelta,rotationValue,stepRotation} from './rotation-gesture';
describe('gesto de rotación',()=>{
 it('mide los cuatro cuadrantes y rechaza el centro',()=>{expect(pointerAngle({x:0,y:0},{x:20,y:0})).toBe(0);expect(pointerAngle({x:0,y:0},{x:0,y:20})).toBe(90);expect(pointerAngle({x:0,y:0},{x:-20,y:0})).toBe(180);expect(pointerAngle({x:0,y:0},{x:0,y:-20})).toBe(-90);expect(pointerAngle({x:0,y:0},{x:1,y:1})).toBeNull();});
 it('cruza el límite angular en ambos sentidos sin saltos',()=>{expect(rotationDelta(179,-179)).toBe(2);expect(rotationDelta(-179,179)).toBe(-2);expect(rotationDelta(5,25)).toBe(20);});
 it('conserva vueltas y ajusta al múltiplo absoluto con Shift',()=>{expect(rotationValue(720,181)).toBe(901);expect(rotationValue(-20,26,true)).toBe(0);expect(rotationValue(0,23,true)).toBe(30);expect(stepRotation(30,-1)).toBe(29);expect(stepRotation(30,1,true)).toBe(45);});
 it('rechaza valores no finitos, incluso desbordamientos',()=>{expect(pointerAngle({x:NaN,y:0},{x:0,y:1})).toBeNull();expect(rotationDelta(Infinity,0)).toBeNull();expect(rotationValue(Number.MAX_VALUE,Number.MAX_VALUE)).toBeNull();expect(stepRotation(NaN,1)).toBeNull();});
});
