import { describe,expect,it } from 'vitest';
import { demoProject, type Project } from './project';
import { adjacentEdit } from './timeline';

function sequence():Project {
 const p=demoProject(),c=p.clips[0];p.clips=[{...c,id:'a',start:2,duration:3},{...c,id:'b',start:8,duration:2},{...c,id:'c',start:4,duration:2,trackId:'audio-1'}];return p;
}
describe('navegación entre cortes',()=>{
 it.each([
  [0,1,2],[2,1,4],[3,1,4],[4,1,5],[5,1,6],[6,1,8],[8,1,10],[10,1,10],[12,1,12],
  [12,-1,10],[10,-1,8],[9,-1,8],[8,-1,6],[6,-1,5],[5,-1,4],[4,-1,2],[2,-1,2],[0,-1,0],
 ] as const)('desde %s, dirección %s, devuelve %s',(time,direction,result)=>expect(adjacentEdit(sequence(),time,direction)).toBe(result));
 it('no modifica el proyecto ni depende del orden de los clips',()=>{const p=sequence();p.clips.reverse();const before=structuredClone(p);expect(adjacentEdit(p,4,1)).toBe(5);expect(p).toEqual(before);});
 it('omite bordes coincidentes',()=>{const p=sequence();p.clips.push({...p.clips[0],id:'d'});expect(adjacentEdit(p,2,1)).toBe(4);expect(adjacentEdit(p,2,-1)).toBe(2);});
 it('incluye pistas ocultas, silenciadas o bloqueadas',()=>{const p=sequence();p.tracks.forEach(t=>{t.hidden=true;t.muted=true;t.locked=true;});expect(adjacentEdit(p,5,1)).toBe(6);});
 it('tolera diferencias de coma flotante junto al borde actual',()=>{expect(adjacentEdit(sequence(),4-1e-8,1)).toBe(5);expect(adjacentEdit(sequence(),4+1e-8,-1)).toBe(2);});
 it('no ignora un borde suficientemente separado',()=>{expect(adjacentEdit(sequence(),4-1e-5,1)).toBe(4);expect(adjacentEdit(sequence(),4+1e-5,-1)).toBe(4);});
 it('con una secuencia vacía deja el cabezal en su posición',()=>{const p=sequence();p.clips=[];expect(adjacentEdit(p,3,1)).toBe(3);expect(adjacentEdit(p,3,-1)).toBe(3);});
 it.each([NaN,Infinity,-Infinity])('no procesa un cabezal no finito %s',time=>expect(adjacentEdit(sequence(),time,1)).toBe(time));
});
