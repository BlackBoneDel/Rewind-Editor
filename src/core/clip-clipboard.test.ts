import {describe,expect,it} from 'vitest';
import {copyClip,pasteClip} from './clip-clipboard';
import {demoProject,projectValid} from './project';
describe('portapapeles interno de clips',()=>{
 it('copia una instantánea y pega sin mutar ni mover originales',()=>{const p=demoProject();p.clips[0].keyframes={opacity:[{at:0,value:0},{at:1,value:1}]};p.clips[0].cropX=25;const snap=copyClip(p,'demo-clip')!;p.clips[0].cropX=90;const n=pasteClip(p,snap,2,'nuevo');expect(n.clips.at(-1)).toMatchObject({id:'nuevo',start:2,cropX:25,keyframes:snap.keyframes});expect(p.clips).toHaveLength(2);expect(n.clips.at(-1)?.keyframes).not.toBe(snap.keyframes);expect(projectValid(n)).toBe(true);});
 it('rechaza identificador repetido, tiempo inválido y límite de secuencia',()=>{const p=demoProject(),c=copyClip(p,'demo-clip')!;for(const time of [-1,NaN,Infinity,86400])expect(pasteClip(p,c,time,'n')).toBe(p);expect(pasteClip(p,c,0,'demo-title')).toBe(p);expect(pasteClip(p,c,0,'')).toBe(p);});
 it('protege pistas bloqueadas, incompatibles y medios ausentes',()=>{const p=demoProject(),c=copyClip(p,'demo-clip')!;p.tracks.find(t=>t.id==='video-1')!.locked=true;expect(pasteClip(p,c,0,'n')).toBe(p);p.tracks.find(t=>t.id==='video-1')!.locked=false;p.assets=[];expect(pasteClip(p,c,0,'n')).toBe(p);c.trackId='audio-1';expect(pasteClip(p,c,0,'n')).toBe(p);});
 it('coloca la copia junto al original en el orden individual',()=>{const p=demoProject();p.layerOrder=['demo-clip','demo-title'];const n=pasteClip(p,copyClip(p,'demo-clip')!,0,'nuevo');expect(n.layerOrder).toEqual(['demo-clip','nuevo','demo-title']);expect(p.layerOrder).toEqual(['demo-clip','demo-title']);});
 it('no incluye audio en el orden visual',()=>{const p=demoProject();p.layerOrder=['demo-clip'];const c={...p.clips[0],kind:'audio' as const,trackId:'audio-1',assetId:'audio'};p.assets.push({id:'audio',name:'audio',kind:'audio',duration:8,mime:'audio/wav',size:1});expect(pasteClip(p,c,0,'nuevo').layerOrder).toEqual(['demo-clip']);});
});
