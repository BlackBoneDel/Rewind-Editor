import { describe,it,expect } from 'vitest';
import { demoProject, projectValid, splitClip } from './project';
import { animatedValue, changeAnimated, keyAt, keyTimelinePosition, removeKeyframe, resolveClipAt, setKeyframe } from './animation';
import { trimLeft } from './timeline';

describe('keyframes',()=>{
  it('interpolates linearly and clamps before and after keys',()=>{let p=demoProject();p=setKeyframe(p,'demo-clip','opacity',0,0);p=setKeyframe(p,'demo-clip','opacity',4,1);const c=p.clips[0];expect(animatedValue(c,'opacity',2)).toBe(.5);expect(animatedValue(c,'opacity',6)).toBe(1);expect(resolveClipAt(c,2).opacity).toBe(.5);});
  it('replaces a key at the same time and remains sorted',()=>{let p=demoProject();p=setKeyframe(p,'demo-clip','x',5,100);p=setKeyframe(p,'demo-clip','x',0,0);p=setKeyframe(p,'demo-clip','x',5,200);expect(p.clips[0].keyframes?.x).toEqual([{at:0,value:0},{at:5,value:200}]);});
  it('tracks content time through trim and split',()=>{let p=demoProject();p=setKeyframe(p,'demo-clip','x',0,0);p=setKeyframe(p,'demo-clip','x',6,60);p=trimLeft(p,'demo-clip',2);expect(animatedValue(p.clips[0],'x',3)).toBe(30);p=splitClip(p,'demo-clip',4);const second=p.clips.find(c=>c.kind==='image'&&c.start===4)!;expect(animatedValue(second,'x',5)).toBe(50);});
  it('changes a key at the playhead instead of silently changing the base',()=>{let p=demoProject();p=setKeyframe(p,'demo-clip','scale',0,1);p=changeAnimated(p,'demo-clip','scale',4,2);expect(p.clips[0].scale).toBe(1);expect(keyAt(p.clips[0],'scale',4)?.value).toBe(2);});
  it('does not add a key outside the clip',()=>{const p=demoProject();expect(setKeyframe(p,'demo-clip','x',9,3)).toBe(p);});
  it('removes key and restores base value when none remain',()=>{let p=demoProject();p=setKeyframe(p,'demo-clip','x',0,5);p=removeKeyframe(p,'demo-clip','x',0);expect(animatedValue(p.clips[0],'x',3)).toBe(0);});
  it('rejects malformed and unsorted keyframes on import',()=>{const p=demoProject();p.clips[0].keyframes={opacity:[{at:2,value:1},{at:1,value:2}]};expect(projectValid(p)).toBe(false);});
  it('honors track lock',()=>{const p=demoProject();p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(setKeyframe(p,'demo-clip','x',0,5)).toBe(p);});
});

describe('valores inválidos',()=>{
  it('no permite animaciones fuera de rango ni tiempos no finitos',()=>{
    const p=demoProject();
    expect(setKeyframe(p,'demo-clip','opacity',0,2)).toBe(p);
    expect(setKeyframe(p,'demo-clip','opacity',0,-1)).toBe(p);
    expect(setKeyframe(p,'demo-clip','scale',0,0)).toBe(p);
    expect(setKeyframe(p,'demo-clip','x',NaN,1)).toBe(p);
    expect(setKeyframe(p,'demo-clip','x',1,NaN)).toBe(p);
    expect(changeAnimated(p,'demo-clip','scale',0,-1)).toBe(p);
    expect(changeAnimated(p,'demo-clip','x',Infinity,1)).toBe(p);
  });
  it('no elimina una clave usando un tiempo no finito',()=>{
    const p=setKeyframe(demoProject(),'demo-clip','x',0,1);expect(removeKeyframe(p,'demo-clip','x',NaN)).toBe(p);
  });
});

describe('límites y selección de claves',()=>{
  it('interpola entre claves con tiempos de origen no nulos',()=>{
    let p=setKeyframe(demoProject(),'demo-clip','x',1,10);p=setKeyframe(p,'demo-clip','x',5,50);expect(animatedValue(p.clips[0],'x',2)).toBe(20);
  });
  it('solo encuentra claves dentro del clip',()=>{
    const p=setKeyframe(demoProject(),'demo-clip','x',0,1);expect(keyAt(p.clips[0],'x',NaN)).toBeUndefined();expect(keyAt(p.clips[0],'x',-1)).toBeUndefined();expect(keyAt(p.clips[0],'x',9)).toBeUndefined();
  });
  it('no altera otros clips cuando elimina una clave o cambia su base',()=>{
    let p=setKeyframe(demoProject(),'demo-clip','x',0,5);const title=p.clips[1];p=removeKeyframe(p,'demo-clip','x',0);expect(p.clips[1]).toBe(title);
    p=changeAnimated(p,'demo-clip','x',0,25);expect(p.clips[0].x).toBe(25);expect(p.clips[1]).toBe(title);
  });
  it('permite claves exactamente en el final del clip',()=>{
    const p=demoProject(),n=setKeyframe(p,'demo-clip','x',8,5);expect(keyAt(n.clips[0],'x',8)?.value).toBe(5);
  });
});

it('ignora claves para clips inexistentes y respeta solo el bloqueo de su pista',()=>{
  let p=demoProject();expect(setKeyframe(p,'missing','x',0,10)).toBe(p);
  p=setKeyframe(p,'demo-clip','x',0,10);p.tracks.find(t=>t.id==='audio-1')!.locked=true;
  p=removeKeyframe(p,'demo-clip','x',0);expect(keyAt(p.clips[0],'x',0)).toBeUndefined();
});

it('no elimina claves de una pista bloqueada aunque otra esté desbloqueada',()=>{
  const p=setKeyframe(demoProject(),'demo-clip','x',0,5);p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(removeKeyframe(p,'demo-clip','x',0)).toBe(p);
});
it('admite una clave en el límite de tolerancia temporal',()=>{
  const p=demoProject();const n=setKeyframe(p,'demo-clip','x',8+1e-7,7);expect(n).not.toBe(p);expect(keyAt(n.clips[0],'x',8)?.value).toBe(7);
});

it('edita y elimina solo la clave más cercana cuando hay vecinas dentro de la tolerancia',()=>{
 const p=demoProject();p.clips[0].keyframes={opacity:[{at:1,value:.1},{at:1.00000005,value:.4},{at:1.00000009,value:.9}]};
 expect(keyAt(p.clips[0],'opacity',1.00000005)?.value).toBe(.4);
 const edited=setKeyframe(p,'demo-clip','opacity',1.00000005,.7);expect(edited.clips[0].keyframes?.opacity).toEqual([{at:1,value:.1},{at:1.00000005,value:.7},{at:1.00000009,value:.9}]);
 const removed=removeKeyframe(edited,'demo-clip','opacity',1.00000005);expect(removed.clips[0].keyframes?.opacity).toEqual([{at:1,value:.1},{at:1.00000009,value:.9}]);
});
it('conserva el instante exacto de una clave al editar cerca de ella',()=>{const p=demoProject();p.clips[0].keyframes={x:[{at:.37,value:3}]};const n=setKeyframe(p,'demo-clip','x',.37000000001,7);expect(n.clips[0].keyframes?.x).toEqual([{at:.37,value:7}]);});
it('no navega a otra clave si el tiempo de la línea pierde precisión',()=>{const p=demoProject(),c=p.clips[0];c.start=80000;c.offset=0;c.keyframes={opacity:[{at:1,value:.2},{at:1+1e-12,value:.8}]};expect(keyTimelinePosition(c,'opacity',c.keyframes.opacity![0])).toBe(80001);expect(keyTimelinePosition(c,'opacity',c.keyframes.opacity![1])).toBeNull();});
