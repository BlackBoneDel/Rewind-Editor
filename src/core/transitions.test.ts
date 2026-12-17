import {describe,expect,it} from 'vitest';
import {animatedValue} from './animation';
import {demoProject,projectValid,type Clip,type Project} from './project';
import {addDissolve,dissolveCandidate} from './transitions';

function sample():Project {
 const p=demoProject(),lower=p.clips.find(c=>c.kind==='image')!;
 p.clips=[{...lower,start:0,duration:3},{...lower,id:'upper',trackId:'upper-track',start:1,duration:4,offset:.5}];
 p.tracks.unshift({id:'upper-track',kind:'video',name:'Superior',muted:false,hidden:false,locked:false});return p;
}
const upper=(p:Project)=>p.clips.find(c=>c.id==='upper')!;
describe('disolución entre pistas',()=>{
 it('usa el solapamiento completo y no altera el clip inferior',()=>{const p=sample(),original=structuredClone(p),n=addDissolve(p,'upper');expect(p).toEqual(original);expect(n.clips[0]).toBe(p.clips[0]);expect(dissolveCandidate(p,'upper')).toEqual({lowerId:p.clips[0].id,duration:2});expect(upper(n).keyframes?.opacity).toEqual([{at:.5,value:0},{at:2.5,value:1}]);expect(projectValid(n)).toBe(true);});
 it.each([[1,0],[1.5,.25],[2,.5],[2.5,.75],[3,1],[4,1]])('interpola correctamente en %s', (time,value)=>expect(animatedValue(upper(addDissolve(sample(),'upper')),'opacity',time)).toBeCloseTo(value));
 it('admite duración ajustable y la limita al cruce',()=>{const p=sample();expect(upper(addDissolve(p,'upper',.5)).keyframes?.opacity).toEqual([{at:.5,value:0},{at:1,value:1}]);expect(upper(addDissolve(p,'upper',8)).keyframes?.opacity).toEqual([{at:.5,value:0},{at:2.5,value:1}]);for(const v of [0,-1,NaN,Infinity,Number.MIN_VALUE])expect(addDissolve(p,'upper',v)).toBe(p);});
 it('conserva otras claves y no reemplaza opacidad',()=>{const p=sample();upper(p).keyframes={x:[{at:0,value:3}]};expect(upper(addDissolve(p,'upper')).keyframes?.x).toEqual([{at:0,value:3}]);upper(p).keyframes!.opacity=[{at:0,value:.5}];expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza más de un candidato inferior',()=>{const p=sample();p.clips.push({...p.clips[0],id:'third'});expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza un tercer clip visual que entra durante el solapamiento',()=>{const p=sample();p.clips.push({...p.clips[0],id:'third',start:2,duration:1});expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza otro clip en la pista superior durante el solapamiento',()=>{const p=sample();p.clips.push({...upper(p),id:'other',start:2,duration:1});expect(addDissolve(p,'upper')).toBe(p);});
 it('admite clips adicionales fuera del solapamiento o en pistas ocultas',()=>{const p=sample();p.tracks.push({id:'hidden',kind:'video',name:'Oculta',muted:false,locked:false,hidden:true});p.clips.push({...p.clips[0],id:'other',start:3,duration:1});expect(addDissolve(p,'upper')).not.toBe(p);p.clips[2].start=2;p.clips[2].trackId='hidden';expect(addDissolve(p,'upper')).not.toBe(p);});
 it.each(['locked','hidden'] as const)('rechaza pista superior %s',key=>{const p=sample();p.tracks[0][key]=true;expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza pista inferior oculta, pero admite pista inferior bloqueada',()=>{const p=sample();p.tracks[2].hidden=true;expect(addDissolve(p,'upper')).toBe(p);p.tracks[2].hidden=false;p.tracks[2].locked=true;expect(addDissolve(p,'upper')).not.toBe(p);});
 it.each([0,.25,.99])('rechaza opacidad base del superior %s',value=>{const p=sample();upper(p).opacity=value;expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza opacidad o claves del inferior',()=>{const p=sample();p.clips[0].opacity=.5;expect(addDissolve(p,'upper')).toBe(p);p.clips[0].opacity=1;p.clips[0].keyframes={opacity:[{at:0,value:1}]};expect(addDissolve(p,'upper')).toBe(p);});
 it.each([[3,1],[0,1],[0,5],[1,4],[0,0]])('rechaza geometría temporal sin cruce válido: %s, %s',(start,duration)=>{const p=sample();p.clips[0].start=start;p.clips[0].duration=duration;expect(addDissolve(p,'upper')).toBe(p);});
 it('exige orden de capas correcto',()=>{const p=sample();p.tracks.reverse();expect(addDissolve(p,'upper')).toBe(p);});
 it('exige clips visuales y pistas diferentes',()=>{const p=sample();upper(p).kind='text';expect(addDissolve(p,'upper')).toBe(p);upper(p).kind='image';p.clips[0].kind='audio';expect(addDissolve(p,'upper')).toBe(p);p.clips[0].kind='image';p.clips[0].trackId='upper-track';expect(addDissolve(p,'upper')).toBe(p);});
 it('ignora selección inexistente y tiempos no finitos',()=>{const p=sample();expect(addDissolve(p,'inexistente')).toBe(p);upper(p).offset=Infinity;expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza pérdida de precisión al generar claves',()=>{const p=sample();upper(p).offset=Number.MAX_VALUE;expect(addDissolve(p,'upper')).toBe(p);});
 it('acepta lista vacía de claves',()=>{const p=sample();upper(p).keyframes={opacity:[]};expect(addDissolve(p,'upper')).not.toBe(p);});
 it('ignora clips ocultos y no visuales al resolver el candidato',()=>{const p=sample();const c:Clip={...p.clips[0],id:'other',kind:'audio',trackId:'audio-1'};p.clips.push(c);expect(addDissolve(p,'upper')).not.toBe(p);});
});
