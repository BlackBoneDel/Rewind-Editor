import { describe, expect, it } from 'vitest';
import { demoProject, projectValid, type Project } from './project';
import { closeGapBefore } from './timeline';

function sequence():Project {
  const p=demoProject();const c=p.clips.find(x=>x.id==='demo-clip')!;
  p.clips=[{...c,id:'first',start:0,duration:3},{...c,id:'selected',start:5,duration:2},{...c,id:'later',start:10,duration:2}];
  return p;
}
const starts=(p:Project)=>Object.fromEntries(p.clips.map(c=>[c.id,c.start]));

describe('cerrar hueco anterior',()=>{
  it('cierra el hueco y desplaza los clips posteriores conservando su distancia',()=>{
    const p=sequence(),before=structuredClone(p),next=closeGapBefore(p,'selected')!;
    expect(starts(next)).toEqual({first:0,selected:3,later:8});expect(p).toEqual(before);expect(projectValid(next)).toBe(true);
  });
  it('cierra el hueco hasta el inicio si no existe clip anterior',()=>{const p=sequence();p.clips=p.clips.slice(1);expect(starts(closeGapBefore(p,'selected')!)).toEqual({selected:0,later:5});});
  it('es independiente del orden de los clips',()=>{const p=sequence();p.clips.reverse();expect(starts(closeGapBefore(p,'selected')!)).toEqual({first:0,selected:3,later:8});});
  it('usa el extremo más cercano entre varios clips anteriores',()=>{const p=sequence();p.clips.push({...p.clips[0],id:'middle',start:3,duration:1});expect(starts(closeGapBefore(p,'selected')!)).toEqual({first:0,selected:4,later:9,middle:3});});
  it('no modifica otras pistas aunque se solapen en el tiempo',()=>{const p=sequence();p.tracks.push({...p.tracks[0],id:'other-track'});p.clips.push({...p.clips[0],id:'other',trackId:'other-track',start:4,duration:8});const n=closeGapBefore(p,'selected')!;expect(n.clips.find(c=>c.id==='other')).toBe(p.clips[3]);expect(starts(n).selected).toBe(3);});
  it('no desplaza clips de otras pistas posteriores o simultáneos',()=>{const p=sequence();p.tracks.push({...p.tracks[0],id:'other-track'});p.clips.push({...p.clips[1],id:'other-same',trackId:'other-track'},{...p.clips[2],id:'other-later',trackId:'other-track'});const n=closeGapBefore(p,'selected')!;expect(starts(n)).toMatchObject({'other-same':5,'other-later':10,selected:3});});
  it('mueve juntos clips que comienzan al mismo tiempo',()=>{const p=sequence();p.clips.push({...p.clips[1],id:'same'});expect(starts(closeGapBefore(p,'selected')!)).toEqual({first:0,selected:3,later:8,same:3});});
  it('conserva los solapamientos entre clips posteriores',()=>{const p=sequence();p.clips[2].start=6;expect(starts(closeGapBefore(p,'selected')!)).toEqual({first:0,selected:3,later:4});});
  it('rechaza un clip anterior solapado con el seleccionado',()=>{const p=sequence();p.clips[0].duration=6;expect(closeGapBefore(p,'selected')).toBeNull();});
  it('rechaza un clip anterior que contiene todo el seleccionado',()=>{const p=sequence();p.clips[0].duration=20;expect(closeGapBefore(p,'selected')).toBeNull();});
  it('no crea una edición cuando los clips ya son contiguos',()=>{const p=sequence();p.clips[0].duration=5;expect(closeGapBefore(p,'selected')).toBe(p);});
  it('no crea una edición si el clip comienza en cero',()=>{const p=sequence();expect(closeGapBefore(p,'first')).toBe(p);});
  it('no crea una edición para un identificador inexistente',()=>{const p=sequence();expect(closeGapBefore(p,'missing')).toBe(p);});
  it('no modifica una pista bloqueada',()=>{const p=sequence();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(closeGapBefore(p,'selected')).toBe(p);});
  it('no modifica claves, offset ni duración',()=>{const p=sequence();p.clips[1].offset=1;p.clips[1].keyframes={opacity:[{at:1,value:.5}]};const c=closeGapBefore(p,'selected')!.clips[1];expect(c).toEqual({...p.clips[1],start:3});});
  it('no altera clips anteriores',()=>{const p=sequence(),n=closeGapBefore(p,'selected')!;expect(n.clips[0]).toBe(p.clips[0]);});
  it('usa el extremo real sin redondearlo a fotogramas',()=>{const p=sequence();p.clips[0].duration=2.123;const n=closeGapBefore(p,'selected')!;expect(n.clips[1].start).toBe(2.123);expect(n.clips[2].start-n.clips[1].start).toBeCloseTo(5,12);});
  it('acepta un hueco positivo pequeño',()=>{const p=sequence();p.clips[0].duration=5-1e-8;const n=closeGapBefore(p,'selected')!;expect(n).not.toBe(p);expect(n.clips[1].start).toBe(5-1e-8);});
  it('rechaza un solapamiento positivo pequeño',()=>{const p=sequence();p.clips[0].duration=5+1e-8;expect(closeGapBefore(p,'selected')).toBeNull();});
  it.each(['image','video','audio','text'] as const)('funciona con clips de tipo %s',kind=>{const p=sequence();p.clips.forEach(c=>{c.kind=kind;});expect(starts(closeGapBefore(p,'selected')!).selected).toBe(3);});
});
