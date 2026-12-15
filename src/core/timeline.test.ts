import { describe,it,expect } from 'vitest';
import { demoProject, makeClip, type Project } from './project';
import { deleteClip, magneticBoundary, magneticPosition, trimLeft, trimRight } from './timeline';

function sequence():Project { const p=demoProject();const a=p.assets[0];p.clips=p.clips.filter(c=>c.id==='demo-clip');p.clips.push({...makeClip(a,'video-1',10),id:'next'});return p; }
describe('timeline editing',()=>{
  it('trims left while retaining source position and end',()=>{ const p=sequence();const n=trimLeft(p,'demo-clip',2);const c=n.clips[0];expect(c.start).toBe(2);expect(c.duration).toBe(6);expect(c.offset).toBe(2);expect(p.clips[0].start).toBe(0); });
  it('can extend left only up to the original media start',()=>{const p=trimLeft(sequence(),'demo-clip',2);expect(trimLeft(p,'demo-clip',-3).clips[0]).toMatchObject({start:0,offset:0,duration:8});});
  it('never trims to zero frames',()=>{const p=sequence();const n=trimLeft(p,'demo-clip',50);expect(n.clips[0].duration).toBeCloseTo(1/30);});
  it('trims right and leaves other clips untouched without ripple',()=>{const p=sequence();const n=trimRight(p,'demo-clip',5)!;expect(n.clips[0].duration).toBe(5);expect(n.clips[1].start).toBe(10);});
  it('ripple trims right and shifts only subsequent clips on the same track',()=>{const p=sequence();const n=trimRight(p,'demo-clip',5,true)!;expect(n.clips[0].duration).toBe(5);expect(n.clips[1].start).toBe(7);});
  it('ripple deletes while preserving the following gap',()=>{const p=sequence();const n=deleteClip(p,'demo-clip',true)!;expect(n.clips).toHaveLength(1);expect(n.clips[0].start).toBe(2);});
  it('rejects ambiguous ripple edits with overlapping clips',()=>{const p=sequence();p.clips[1].start=6;expect(deleteClip(p,'demo-clip',true)).toBeNull();expect(trimRight(p,'demo-clip',5,true)).toBeNull();expect(deleteClip(p,'demo-clip',false)?.clips).toHaveLength(1);});
  it('does not edit locked tracks',()=>{const p=sequence();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(trimLeft(p,'demo-clip',2)).toBe(p);expect(trimRight(p,'demo-clip',3)).toBe(p);expect(deleteClip(p,'demo-clip')).toBe(p);});
  it('snaps either end to nearby clips and the playhead',()=>{const p=sequence(),c=p.clips[0];expect(magneticPosition(p,c,2.03,15,.15)).toBe(2);expect(magneticBoundary(p,c,9.97,15,.15)).toBe(10);});
  it('constrains source-backed right trims to asset duration',()=>{const p=sequence();p.assets[0].kind='video';p.assets[0].duration=9;p.clips[0].kind='video';const n=trimRight(p,'demo-clip',20)!;expect(n.clips[0].duration).toBe(9);});
});

describe('protección de recortes',()=>{
  it('ignora tiempos no finitos sin corromper el proyecto',()=>{
    const p=sequence();expect(trimLeft(p,'demo-clip',NaN)).toBe(p);expect(trimRight(p,'demo-clip',Infinity)).toBe(p);
  });
});

describe('ripple con múltiples pistas',()=>{
  it('recorta un clip que empieza después de cero sin corromper su duración',()=>{
    const p=sequence();const n=trimRight(p,'next',15)!;expect(n.clips.find(c=>c.id==='next')?.duration).toBe(5);
    const min=trimRight(p,'next',0)!;expect(min.clips.find(c=>c.id==='next')?.duration).toBeCloseTo(1/30);
  });
  it('solo desplaza clips posteriores de la misma pista',()=>{
    const p=sequence();p.clips.push({...p.clips[1],id:'other',trackId:'video-2'});p.tracks.push({...p.tracks.find(t=>t.id==='video-1')!,id:'video-2'});
    const n=deleteClip(p,'demo-clip',true)!;expect(n.clips.find(c=>c.id==='next')?.start).toBe(2);expect(n.clips.find(c=>c.id==='other')?.start).toBe(10);
  });
});

it('el imán incluye la distancia umbral',()=>{
  const p=sequence();p.clips=p.clips.filter(c=>c.id==='demo-clip');expect(magneticPosition(p,p.clips[0],2,2.2,.2)).toBeCloseTo(2.2);
});
it('ripple trata el borde de tolerancia como clip posterior',()=>{
  const p=sequence();p.clips[1].start=8-1e-7;const n=trimRight(p,'demo-clip',5,true)!;expect(n.clips[1].start).toBeCloseTo(5-1e-7,9);
});
