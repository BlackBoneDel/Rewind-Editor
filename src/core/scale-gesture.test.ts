import {describe,it,expect} from 'vitest';
import {gestureScale,stepScale} from './scale-gesture';
const c={x:100,y:100},s={x:140,y:130};
describe('escalar desde el centro',()=>{
 it('no salta al empezar y escala al mover sobre el radio',()=>{expect(gestureScale(1,c,s,s)).toBe(1);expect(gestureScale(1,c,s,{x:180,y:160})).toBe(2);expect(gestureScale(2,c,s,{x:120,y:115})).toBe(1);});
 it('ignora desplazamiento perpendicular y funciona en ángulos distintos',()=>{expect(gestureScale(1,c,s,{x:110,y:170})).toBe(1);expect(gestureScale(1,c,{x:60,y:100},{x:20,y:100})).toBe(2);});
 it('limita la escala y conserva proyectos importados mayores al máximo',()=>{expect(gestureScale(1,c,s,c)).toBe(.01);expect(gestureScale(1,c,s,{x:1000,y:1000})).toBe(5);expect(gestureScale(6,c,s,s)).toBe(6);expect(stepScale(6,1)).toBe(6);expect(stepScale(6,-1)).toBe(5.95);});
 it('rechaza valores no finitos y radios demasiado pequeños',()=>{expect(gestureScale(0,c,s,s)).toBeNull();expect(gestureScale(1,c,c,s)).toBeNull();expect(gestureScale(1,c,s,{x:NaN,y:1})).toBeNull();expect(stepScale(Infinity,1)).toBeNull();});
 it('admite pasos de teclado normales y grandes',()=>{expect(stepScale(1,1)).toBe(1.05);expect(stepScale(1,-1,true)).toBe(.75);expect(stepScale(.01,-1)).toBe(.01);});
});
