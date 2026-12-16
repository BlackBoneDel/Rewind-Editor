import {describe,expect,it} from 'vitest';
import {demoProject,projectValid,splitClip,type Project} from './project';
import {addWipe,removeWipe,wipeClipPath,wipeRect,wipeValid,type WipeKind} from './wipe';
import {addDissolve} from './transitions';
function sample():Project{const p=demoProject(),lower=p.clips[0];p.clips=[{...lower,start:0,duration:3},{...lower,id:'upper',trackId:'top',start:1,duration:4,offset:.5}];p.tracks.unshift({id:'top',kind:'video',name:'Frente',muted:false,hidden:false,locked:false});return p;}
const cases:[WipeKind,{x:number;y:number;width:number;height:number}][]=[['left',{x:0,y:0,width:.5,height:1}],['right',{x:.5,y:0,width:.5,height:1}],['down',{x:0,y:0,width:1,height:.5}],['up',{x:0,y:.5,width:1,height:.5}]];
describe('barridos entre pistas',()=>{
 it.each(cases)('%s conserva pistas y recortes y revela en la dirección correcta',(kind,expected)=>{const p=sample(),before=structuredClone(p),n=addWipe(p,'upper',kind,2);expect(p).toEqual(before);expect(n.clips[0]).toBe(p.clips[0]);expect(n.clips[1].wipe).toEqual({kind,at:.5,duration:2});expect(wipeRect(n.clips[1],2)).toEqual(expected);expect(projectValid(n)).toBe(true);});
 it.each(cases)('%s va de cero a uno y se mantiene',(kind)=>{const p=addWipe(sample(),'upper',kind,1),c=p.clips[1],start=wipeRect(c,1)!,end=wipeRect(c,2)!,after=wipeRect(c,4)!;expect(start.width*start.height).toBe(0);expect(end.width*end.height).toBe(1);expect(after).toEqual(end);});
 it.each(cases)('%s limita una duración larga al solapamiento',(kind)=>{const n=addWipe(sample(),'upper',kind,100);expect(n.clips[1].wipe?.duration).toBe(2);});
 it('conserva otras claves y mantiene la máscara al dividir',()=>{const p=sample();p.clips[1].keyframes={x:[{at:.5,value:100}]};const n=addWipe(p,'upper','left',2);expect(n.clips[1].keyframes).toEqual(p.clips[1].keyframes);const pieces=splitClip(n,'upper',2).clips.filter(c=>c.trackId==='top');expect(pieces).toHaveLength(2);expect(wipeRect(pieces[1],2)?.width).toBe(.5);expect(projectValid({...n,clips:pieces.concat(n.clips[0])})).toBe(true);});
 it.each([0,-1,NaN,Infinity])('rechaza duración inválida %s',seconds=>{const p=sample();expect(addWipe(p,'upper','left',seconds)).toBe(p);});
 it('rechaza efecto desconocido y candidato ausente',()=>{const p=sample();expect(addWipe(p,'upper','bad' as WipeKind,1)).toBe(p);expect(addWipe(p,'none','left',1)).toBe(p);});
 it('no sobrescribe un barrido ni aplica otro tipo sobre él',()=>{const p=addWipe(sample(),'upper','left',1);expect(addWipe(p,'upper','right',1)).toBe(p);expect(addDissolve(p,'upper')).toBe(p);});
 it('rechaza un clip inferior con barrido previo',()=>{const p=sample();p.clips[0].wipe={kind:'left',at:0,duration:1};expect(addWipe(p,'upper','right',1)).toBe(p);});
 it('respeta el bloqueo al aplicar y quitar',()=>{const p=sample();p.tracks[0].locked=true;expect(addWipe(p,'upper','left',1)).toBe(p);p.tracks[0].locked=false;const n=addWipe(p,'upper','left',1);n.tracks[0].locked=true;expect(removeWipe(n,'upper')).toBe(n);n.tracks[0].locked=false;const cleared=removeWipe(n,'upper');expect(cleared.clips[1].wipe).toBeUndefined();expect(projectValid(cleared)).toBe(true);expect(removeWipe(cleared,'upper')).toBe(cleared);});
 it('convierte el mismo rectángulo a clip-path',()=>{const p=addWipe(sample(),'upper','left',2);expect(wipeClipPath(p.clips[1],2)).toBe('inset(0% 50% 0% 0%)');expect(wipeClipPath(p.clips[0],2)).toBeUndefined();});
 it('ignora tiempos no finitos',()=>{const p=addWipe(sample(),'upper','left',2);expect(wipeRect(p.clips[1],NaN)).toBeNull();expect(wipeRect(p.clips[1],Infinity)).toBeNull();});
 it('no revela un barrido cuyo inicio de contenido todavía no se alcanzó',()=>{const p=addWipe(sample(),'upper','left',2);p.clips[1].wipe!.at=1;expect(wipeRect(p.clips[1],1)).toEqual({x:0,y:0,width:0,height:1});});
 it.each([null,[],{}, {kind:'bad',at:0,duration:1},{kind:'left',at:-1,duration:1},{kind:'left',at:0,duration:0},{kind:'left',at:0,duration:NaN},{kind:'left',at:Infinity,duration:1},{kind:'left',at:Number.MAX_VALUE,duration:1},{kind:'left',at:Number.MAX_VALUE,duration:Number.MAX_VALUE}])('rechaza barrido corrupto: %s',w=>{expect(wipeValid(w)).toBe(false);const p=sample();(p.clips[1] as unknown as {wipe:unknown}).wipe=w;expect(projectValid(p)).toBe(false);});
 it.each(cases)('valida barrido %s al importar',(kind)=>expect(wipeValid({kind,at:0,duration:1})).toBe(true));
 it('rechaza barrido en texto o audio',()=>{const p=demoProject();p.clips[1].wipe={kind:'left',at:0,duration:1};expect(projectValid(p)).toBe(false);p.clips[1].kind='audio';expect(projectValid(p)).toBe(false);});
});
