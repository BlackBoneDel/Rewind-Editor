import {describe,expect,it} from 'vitest';
import {demoProject,projectValid} from './project';
import {moveClipToTrack} from './timeline';
function sample(){const p=demoProject();p.tracks.push({id:'v2',kind:'video',name:'Vídeo 2',muted:false,hidden:false,locked:false},{id:'t2',kind:'text',name:'Texto 2',muted:false,hidden:false,locked:false});return p;}
describe('cambiar clip de pista',()=>{
 it('conserva contenido y tiempo, y no altera el original',()=>{const p=sample(),before=structuredClone(p),n=moveClipToTrack(p,'demo-clip','v2');expect(p).toEqual(before);expect(n.clips[0]).toEqual({...p.clips[0],trackId:'v2'});expect(n.clips[1]).toBe(p.clips[1]);expect(projectValid(n)).toBe(true);});
 it('admite texto',()=>{const p=sample();expect(moveClipToTrack(p,'demo-title','t2').clips[1].trackId).toBe('t2');});
 it('rechaza origen bloqueado',()=>{const p=sample();p.tracks[1].locked=true;expect(moveClipToTrack(p,'demo-clip','v2')).toBe(p);});
 it('rechaza destino bloqueado',()=>{const p=sample();p.tracks[3].locked=true;expect(moveClipToTrack(p,'demo-clip','v2')).toBe(p);});
 it.each(['audio-1','text-1','t2','absente','video-1'])('ignora destino incompatible o idéntico %s',id=>{const p=sample();expect(moveClipToTrack(p,'demo-clip',id)).toBe(p);});
 it('ignora clip desconocido',()=>{const p=sample();expect(moveClipToTrack(p,'no','v2')).toBe(p);});
});
