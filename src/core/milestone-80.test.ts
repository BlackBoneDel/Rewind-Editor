import {describe,expect,it} from 'vitest';
import {demoProject,makeClip,projectValid} from './project';
import {compactTrack} from './compact-track';
import {addMarker,removeMarker,adjacentMarker} from './markers';
import {magneticBoundary,magneticPosition} from './timeline';
import {animatedValue} from './animation';
import {addAudioCrossfade} from './audio-crossfade';
import {toggleMediaFlip} from './media-fit';
const sample=()=>demoProject();
describe('marcadores y compactación',()=>{
 it('añade ordenados en frames, ignora duplicados y permite eliminar',()=>{let p=sample();p=addMarker(p,2);p=addMarker(p,1);expect(p.markers).toEqual([1,2]);expect(addMarker(p,1)).toBe(p);const q=removeMarker(p,1);expect(q.markers).toEqual([2]);expect(removeMarker(q,1)).toBe(q);expect(projectValid(q)).toBe(true);});
 it('navega sin saltar al marcador actual ni fuera de la duración',()=>{const p=sample();p.markers=[1,2,4];expect(adjacentMarker(p,1,1,3)).toBe(2);expect(adjacentMarker(p,2,1,3)).toBeNull();expect(adjacentMarker(p,2,-1,3)).toBe(1);});
 it('rechaza tiempos inválidos, matrices dispersas y marcadores repetidos',()=>{const p=sample();for(const n of [NaN,Infinity,-1,86401])expect(addMarker(p,n)).toBe(p);for(const marks of [[1,1],[2,1],[NaN],[86401],Array(1)]){const q=structuredClone(p);q.markers=marks;expect(projectValid(q)).toBe(false);}});
 it('permite usar marcadores como puntos de ajuste magnético',()=>{const p=sample();p.markers=[2.5];const c=p.clips[0];expect(magneticPosition(p,c,2.48,0,.1)).toBe(2.5);expect(magneticBoundary(p,c,2.48,0,.1)).toBe(2.5);});
 it('cierra huecos sin separar clips superpuestos ni mover otras pistas',()=>{const p=sample(),c=p.clips[0];p.clips=[{...c,id:'a',start:2,duration:3},{...c,id:'b',start:4,duration:3},{...c,id:'c',start:10,duration:2},p.clips[1]];const q=compactTrack(p,'video-1');expect(q.clips.map(c=>c.start)).toEqual([0,2,5,0]);expect(p.clips.map(c=>c.start)).toEqual([2,4,10,0]);expect(q.clips[3]).toBe(p.clips[3]);expect(projectValid(q)).toBe(true);expect(compactTrack(q,'video-1')).toBe(q);});
 it('no compacta pistas bloqueadas o inexistentes',()=>{const p=sample();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(compactTrack(p,'video-1')).toBe(p);expect(compactTrack(p,'none')).toBe(p);});
});
describe('curvas y mezcla',()=>{
 it('mantiene el valor hasta la clave siguiente incluyendo un extremo exacto',()=>{const p=sample(),c=p.clips[0];c.keyframes={opacity:[{at:0,value:.2,easing:'hold'},{at:1,value:.8},{at:2,value:.1}]};expect(animatedValue(c,'opacity',.999)).toBe(.2);expect(animatedValue(c,'opacity',1)).toBeCloseTo(.8);expect(projectValid(p)).toBe(true);});
 it('aplica potencia constante con curvas complementarias',()=>{const p=sample(),asset={id:'a',name:'a',kind:'audio' as const,duration:10,mime:'audio/wav',size:1};p.assets.push(asset);p.tracks.push({id:'audio-2',kind:'audio',name:'Audio 2',muted:false,locked:false,hidden:false});p.clips.push({...makeClip(asset,'audio-1',0),id:'out',duration:4},{...makeClip(asset,'audio-2',3),id:'in',duration:3});const q=addAudioCrossfade(p,'in',1,'equal-power'),a=q.clips.find(c=>c.id==='out')!,b=q.clips.find(c=>c.id==='in')!;for(const progress of [0,.25,.5,.75,1]){const x=animatedValue(a,'volume',3+progress),y=animatedValue(b,'volume',3+progress);expect(x*x+y*y).toBeCloseTo(1,10);}expect(projectValid(q)).toBe(true);expect(addAudioCrossfade(p,'in',1,'bad' as 'linear')).toBe(p);});
});
describe('fondo y volteo',()=>{
 it('valida color de fondo de seis dígitos y mantiene predeterminado',()=>{const p=sample();expect(projectValid(p)).toBe(true);p.background='#2a7BCD';expect(projectValid(p)).toBe(true);for(const bad of ['red','#abc','#12345678','javascript:']){p.background=bad;expect(projectValid(p)).toBe(false);}});
 it('voltea cada eje sin mutar y permite restablecerlo',()=>{const p=sample();let q=toggleMediaFlip(p,'demo-clip','flipX');q=toggleMediaFlip(q,'demo-clip','flipY');expect(q.clips[0]).toMatchObject({flipX:true,flipY:true});expect(p.clips[0].flipX).toBeUndefined();q=toggleMediaFlip(q,'demo-clip','flipX');expect(q.clips[0].flipX).toBeUndefined();expect(q.clips[0].flipY).toBe(true);expect(projectValid(q)).toBe(true);});
 it('protege texto, pistas bloqueadas y valores almacenados inválidos',()=>{const p=sample();expect(toggleMediaFlip(p,'demo-title','flipX')).toBe(p);p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(toggleMediaFlip(p,'demo-clip','flipX')).toBe(p);(p.clips[0] as unknown as Record<string,unknown>).flipY='yes';expect(projectValid(p)).toBe(false);});
});
