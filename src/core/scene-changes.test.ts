import {describe,expect,it} from 'vitest';
import {SceneChangeCollector,sceneDifference,SCENE_WIDTH,SCENE_HEIGHT} from './scene-changes';
const pixels=(value:number)=>{const data=new Uint8ClampedArray(SCENE_WIDTH*SCENE_HEIGHT*4);for(let i=0;i<data.length;i+=4){data[i]=data[i+1]=data[i+2]=value;data[i+3]=255;}return data;};
describe('comparación visual acotada',()=>{
 it('mide diferencias RGB normalizadas sin contar el canal alfa',()=>{const black=pixels(0),white=pixels(255);expect(sceneDifference(black,black)).toBe(0);expect(sceneDifference(black,white)).toBe(1);white[3]=0;expect(sceneDifference(black,white)).toBe(1);});
 it('descarta cambios pequeños, agrupa cercanos y conserva el mayor',()=>{const c=new SceneChangeCollector();c.add(0,pixels(0));c.add(.5,pixels(20));c.add(1,pixels(255));c.add(1.5,pixels(0));c.add(2.5,pixels(255));expect(c.results().map(x=>x.time)).toEqual([1.5,2.5]);expect(c.results()[0].score).toBe(1);});
 it('conserva una copia de los píxeles y devuelve una copia de resultados',()=>{const c=new SceneChangeCollector(),first=pixels(0);c.add(0,first);first.fill(255);c.add(.5,pixels(255));const result=c.results();expect(result).toHaveLength(1);result[0].score=0;expect(c.results()[0].score).toBe(1);});
 it('rechaza dimensiones o tiempos inválidos',()=>{const c=new SceneChangeCollector();expect(()=>sceneDifference(pixels(0),new Uint8ClampedArray(2))).toThrow();expect(()=>c.add(NaN,pixels(0))).toThrow();expect(()=>c.add(0,new Uint8ClampedArray(2))).toThrow();c.add(0,pixels(0));for(const time of [0,-1,61,Infinity])expect(()=>c.add(time,pixels(0))).toThrow();});
 it('limita el número de resultados',()=>{const c=new SceneChangeCollector();for(let i=0;i<=60;i++)c.add(i,pixels(i%2?255:0));expect(c.results()).toHaveLength(60);});
});
