import {describe,expect,it} from 'vitest';
import {demoProject,projectValid,type Project} from './project';
import {addSceneMarkers} from './scene-markers';

function example():Project{
 const p=demoProject();p.assets[0]={...p.assets[0],kind:'video',mime:'video/webm',duration:8};p.clips[0]={...p.clips[0],kind:'video',start:2,duration:4,offset:1};return p;
}
describe('marcadores visuales revisados',()=>{
 it('traduce tiempos relativos a la secuencia sin cambiar clips y ordena el lote',()=>{
  const p=example();p.markers=[1,3,7];const result=addSceneMarkers(p,'demo-clip',[.5,1,2])!;
  expect(result.added).toBe(2);expect(result.project.markers).toEqual([1,2.5,3,4,7]);expect(p.markers).toEqual([1,3,7]);expect(result.project.clips).toBe(p.clips);expect(projectValid(result.project)).toBe(true);
 });
 it('no crea historial cuando todos los puntos ya tienen marcadores',()=>{const p=example();p.markers=[2.5,3];expect(addSceneMarkers(p,'demo-clip',[.5,1])).toEqual({project:p,added:0});});
 it('rechaza lotes inválidos sin efectuar una operación parcial',()=>{
  const p=example();for(const times of [[],[0],[4],[-.5],[NaN],[Infinity],[.5,.5],[1,.5],[.3],[.5,4],Array(61).fill(.5)])expect(addSceneMarkers(p,'demo-clip',times)).toBeNull();
  expect(addSceneMarkers(p,'missing',[.5])).toBeNull();p.clips[0].kind='image';expect(addSceneMarkers(p,'demo-clip',[.5])).toBeNull();expect(p.markers).toBeUndefined();
 });
 it('rechaza un lote si excede el máximo sin aplicar parcialmente',()=>{const p=example();p.markers=Array.from({length:4999},(_,i)=>100+i);expect(addSceneMarkers(p,'demo-clip',[.5,1])).toBeNull();expect(p.markers).toHaveLength(4999);expect(addSceneMarkers(p,'demo-clip',[.5])?.added).toBe(1);});
 it('ajusta al fotograma del proyecto y comprueba los límites del clip',()=>{const p=example();p.fps=25;expect(addSceneMarkers(p,'demo-clip',[.5])?.project.markers).toEqual([2.52]);p.clips[0].duration=.51;p.fps=1;expect(addSceneMarkers(p,'demo-clip',[.5])).toBeNull();});
});
