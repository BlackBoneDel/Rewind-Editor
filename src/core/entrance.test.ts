import {describe,expect,it} from 'vitest';
import {animatedValue} from './animation';
import {demoProject,projectValid,type Project} from './project';
import {applyEntrance,entranceDefinition,type EntranceEffect} from './entrance';
function sample():Project{const p=demoProject();const c=p.clips[0];c.start=5;c.offset=2;c.duration=4;c.x=100;c.y=50;c.scale=2;c.opacity=.8;return p;}
const choices:[EntranceEffect,string,number,number][]=[['fade','opacity',0,.8],['left','x',-200,100],['right','x',400,100],['up','y',-250,50],['down','y',350,50],['zoom','scale',1,2]];
describe('animaciones de entrada',()=>{
 it.each(choices)('%s crea claves lineales en %s',(effect,property,start,end)=>{const p=sample(),before=structuredClone(p),n=applyEntrance(p,'demo-clip',effect,2,300),c=n.clips[0];expect(p).toEqual(before);expect(n.clips[1]).toBe(p.clips[1]);expect(c.keyframes?.[property as keyof NonNullable<typeof c.keyframes>]).toEqual([{at:2,value:start},{at:4,value:end}]);expect(animatedValue(c,property as 'x',6)).toBeCloseTo((start+end)/2);expect(projectValid(n)).toBe(true);});
 it.each(choices)('%s llega al valor original y lo mantiene',(effect,property,_start,end)=>{const c=applyEntrance(sample(),'demo-clip',effect,2,300).clips[0];expect(animatedValue(c,property as 'x',7)).toBeCloseTo(end);expect(animatedValue(c,property as 'x',8)).toBeCloseTo(end);});
 it('limita la duración al clip',()=>{const p=sample();expect(entranceDefinition(p,'demo-clip','fade',20,300)?.keys).toEqual([{at:2,value:0},{at:6,value:.8}]);});
 it('conserva claves de otras propiedades y admite combinaciones',()=>{const p=sample();p.clips[0].keyframes={rotation:[{at:2,value:10}]};const a=applyEntrance(p,'demo-clip','fade',1,300),b=applyEntrance(a,'demo-clip','left',1,300);expect(b.clips[0].keyframes).toMatchObject({rotation:[{at:2,value:10}],opacity:[{at:2,value:0},{at:3,value:.8}],x:[{at:2,value:-200},{at:3,value:100}]});});
 it.each(choices)('no sobrescribe las claves de %s',(effect,property)=>{const p=sample();p.clips[0].keyframes={[property]:[{at:2,value:1}]};expect(applyEntrance(p,'demo-clip',effect,1,300)).toBe(p);});
 it('admite listas de claves vacías',()=>{const p=sample();p.clips[0].keyframes={x:[]};expect(applyEntrance(p,'demo-clip','left',1,300)).not.toBe(p);});
 it('admite texto',()=>{const p=sample();expect(applyEntrance(p,'demo-title','fade',1,300)).not.toBe(p);});
 it('rechaza audio, pista bloqueada, pista desconocida y selección ausente',()=>{const p=sample();p.clips[0].kind='audio';expect(applyEntrance(p,'demo-clip','fade',1,300)).toBe(p);p.clips[0].kind='image';p.tracks[1].locked=true;expect(applyEntrance(p,'demo-clip','fade',1,300)).toBe(p);p.tracks[1].locked=false;p.clips[0].trackId='ausente';expect(applyEntrance(p,'demo-clip','fade',1,300)).toBe(p);expect(applyEntrance(p,'nada','fade',1,300)).toBe(p);});
 it.each([0,-1,NaN,Infinity])('rechaza duración solicitada %s',seconds=>{const p=sample();expect(applyEntrance(p,'demo-clip','fade',seconds,300)).toBe(p);});
 it.each([0,-1,NaN,Infinity,10001])('rechaza distancia desplazada %s',distance=>{const p=sample();expect(applyEntrance(p,'demo-clip','left',1,distance)).toBe(p);});
 it('acepta distancia 10000 y no necesita distancia para aparecer o acercar',()=>{const p=sample();expect(applyEntrance(p,'demo-clip','left',1,10000)).not.toBe(p);expect(applyEntrance(p,'demo-clip','fade',1,NaN)).not.toBe(p);expect(applyEntrance(p,'demo-clip','zoom',1,NaN)).not.toBe(p);});
 it('rechaza valores no finitos o tiempos que pierden precisión',()=>{const p=sample();p.clips[0].offset=Number.MAX_VALUE;expect(applyEntrance(p,'demo-clip','fade',1,300)).toBe(p);p.clips[0].offset=0;p.clips[0].x=Infinity;expect(applyEntrance(p,'demo-clip','left',1,300)).toBe(p);p.clips[0].duration=Infinity;expect(applyEntrance(p,'demo-clip','fade',1,300)).toBe(p);});
 it('rechaza escala inválida y opacidad fuera de rango',()=>{const p=sample();p.clips[0].scale=0;expect(applyEntrance(p,'demo-clip','zoom',1,300)).toBe(p);p.clips[0].opacity=2;expect(applyEntrance(p,'demo-clip','fade',1,300)).toBe(p);});
 it('rechaza un identificador de efecto desconocido',()=>{const p=sample();expect(applyEntrance(p,'demo-clip','random' as EntranceEffect,1,300)).toBe(p);});
});
