import {describe,expect,it} from 'vitest';
import {demoProject,projectValid,type Project} from './project';
import {addOpacityFades,animatedValue} from './animation';
function sample():Project{const p=demoProject();p.clips=p.clips.filter(c=>c.id==='demo-clip');p.clips[0].duration=4;return p;}
const keys=(p:Project)=>p.clips[0].keyframes?.opacity;
describe('fundidos de opacidad',()=>{
 it('crea entrada y salida lineales de un segundo sin modificar el original',()=>{const p=sample(),before=structuredClone(p),n=addOpacityFades(p,'demo-clip');expect(p).toEqual(before);expect(keys(n)).toEqual([{at:0,value:0},{at:1,value:1},{at:3,value:1},{at:4,value:0}]);expect(projectValid(n)).toBe(true);});
 it.each([[0,0],[.25,.25],[.5,.5],[1,1],[2,1],[3,1],[3.5,.5],[4,0]])('interpola en %s a %s',(time,value)=>{const c=addOpacityFades(sample(),'demo-clip').clips[0];expect(animatedValue(c,'opacity',time)).toBeCloseTo(value);});
 it.each([.1,.25,.5,1,1.5])('permite una duración personalizada de %s segundos',seconds=>{const p=sample(),n=addOpacityFades(p,'demo-clip',seconds);expect(keys(n)).toEqual([{at:0,value:0},{at:seconds,value:1},{at:4-seconds,value:1},{at:4,value:0}]);expect(projectValid(n)).toBe(true);});
 it.each([0,-1,Infinity,NaN])('rechaza una duración inválida: %s',seconds=>{const p=sample();expect(addOpacityFades(p,'demo-clip',seconds)).toBe(p);});
 it('limita una duración solicitada larga a media duración del clip',()=>{expect(keys(addOpacityFades(sample(),'demo-clip',20))).toEqual([{at:0,value:0},{at:2,value:1},{at:4,value:0}]);});
 it('usa un único punto medio para clips cortos',()=>{const p=sample();p.clips[0].duration=.5;expect(keys(addOpacityFades(p,'demo-clip'))).toEqual([{at:0,value:0},{at:.25,value:1},{at:.5,value:0}]);});
 it('usa un único punto medio a dos segundos',()=>{const p=sample();p.clips[0].duration=2;expect(keys(addOpacityFades(p,'demo-clip'))).toEqual([{at:0,value:0},{at:1,value:1},{at:2,value:0}]);});
 it.each([.5,1,2])('conserva la meseta en un clip de %s s con fundido corto',duration=>{const p=sample();p.clips[0].duration=duration;const n=addOpacityFades(p,'demo-clip',.1);expect(keys(n)).toEqual([{at:0,value:0},{at:.1,value:1},{at:duration-.1,value:1},{at:duration,value:0}]);expect(animatedValue(n.clips[0],'opacity',duration/2)).toBe(1);expect(animatedValue(n.clips[0],'opacity',duration-.05)).toBeCloseTo(.5);});
 it('respeta offset y posición en la secuencia',()=>{const p=sample(),c=p.clips[0];c.offset=2;c.start=5;const n=addOpacityFades(p,'demo-clip'),clip=n.clips[0];expect(keys(n)).toEqual([{at:2,value:0},{at:3,value:1},{at:5,value:1},{at:6,value:0}]);expect(animatedValue(clip,'opacity',5.5)).toBeCloseTo(.5);});
 it('usa la opacidad original como máximo',()=>{const p=sample();p.clips[0].opacity=.4;const c=addOpacityFades(p,'demo-clip').clips[0];expect(animatedValue(c,'opacity',.5)).toBeCloseTo(.2);expect(animatedValue(c,'opacity',2)).toBe(.4);});
 it('no sustituye claves de opacidad preexistentes',()=>{const p=sample();p.clips[0].keyframes={opacity:[{at:0,value:.4}]};expect(addOpacityFades(p,'demo-clip')).toBe(p);});
 it('conserva claves de otras propiedades',()=>{const p=sample();p.clips[0].keyframes={x:[{at:0,value:10}]};const n=addOpacityFades(p,'demo-clip');expect(n.clips[0].keyframes?.x).toEqual([{at:0,value:10}]);});
 it('acepta una lista vacía de claves de opacidad',()=>{const p=sample();p.clips[0].keyframes={opacity:[]};expect(keys(addOpacityFades(p,'demo-clip'))).toHaveLength(4);});
 it('no edita una pista bloqueada',()=>{const p=sample();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(addOpacityFades(p,'demo-clip')).toBe(p);});
 it('no modifica clips de audio',()=>{const p=sample();p.clips[0].kind='audio';expect(addOpacityFades(p,'demo-clip')).toBe(p);});
 it('admite texto',()=>{const p=demoProject();p.clips=p.clips.filter(c=>c.kind==='text');expect(keys(addOpacityFades(p,'demo-title'))).toHaveLength(4);});
 it('ignora un clip inexistente',()=>{const p=sample();expect(addOpacityFades(p,'no-existe')).toBe(p);});
 it('conserva los otros clips sin cambiar su identidad',()=>{const p=demoProject(),n=addOpacityFades(p,'demo-clip');expect(n.clips[1]).toBe(p.clips[1]);});
 it('rechaza tiempos que desbordan o pierden precisión',()=>{const p=sample();p.clips[0].offset=Number.MAX_VALUE;expect(addOpacityFades(p,'demo-clip')).toBe(p);});
 it('rechaza duración no finita',()=>{const p=sample();p.clips[0].duration=Infinity;expect(addOpacityFades(p,'demo-clip')).toBe(p);});
 it('mantiene el punto medio ordenado con decimales',()=>{const p=sample();p.clips[0].offset=.1;p.clips[0].duration=.2;expect(projectValid(addOpacityFades(p,'demo-clip'))).toBe(true);expect(keys(addOpacityFades(p,'demo-clip'))).toHaveLength(3);});
});
