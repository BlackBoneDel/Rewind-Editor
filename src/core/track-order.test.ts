import {describe,expect,it} from 'vitest';
import {demoProject} from './project';
import {reorderTrack,type TrackOrderMove} from './track-order';

const base=()=>demoProject();
const ids=(p:ReturnType<typeof base>)=>p.tracks.map(t=>t.id);
describe('orden de capas por pista',()=>{
 it.each<[string,TrackOrderMove,string[]]>([
  ['text-1','forward',['text-1','video-1','audio-1']],['text-1','front',['text-1','video-1','audio-1']],
  ['text-1','backward',['video-1','text-1','audio-1']],['text-1','back',['video-1','audio-1','text-1']],
  ['video-1','forward',['video-1','text-1','audio-1']],['video-1','front',['video-1','text-1','audio-1']],
  ['video-1','backward',['text-1','audio-1','video-1']],['video-1','back',['text-1','audio-1','video-1']],
  ['audio-1','forward',['text-1','audio-1','video-1']],['audio-1','front',['audio-1','text-1','video-1']],
  ['audio-1','backward',['text-1','video-1','audio-1']],['audio-1','back',['text-1','video-1','audio-1']],
 ])('mueve %s mediante %s', (id,move,expected)=>{const p=base();expect(ids(reorderTrack(p,id,move))).toEqual(expected);});
 it.each<TrackOrderMove>(['forward','front','backward','back'])('una pista bloqueada no se mueve: %s',move=>{const p=base();p.tracks[1].locked=true;expect(reorderTrack(p,'video-1',move)).toBe(p);});
 it.each<TrackOrderMove>(['forward','front','backward','back'])('un identificador desconocido no modifica el proyecto: %s',move=>{const p=base();expect(reorderTrack(p,'ausente',move)).toBe(p);});
 it('no muta las pistas ni los clips originales',()=>{const p=base(),copy=structuredClone(p),result=reorderTrack(p,'video-1','front');expect(p).toEqual(copy);expect(result).not.toBe(p);expect(result.tracks).not.toBe(p.tracks);expect(result.clips).toBe(p.clips);expect(result.assets).toBe(p.assets);});
 it('no crea una edición si el orden ya es el deseado',()=>{const p=base();expect(reorderTrack(p,'text-1','front')).toBe(p);expect(reorderTrack(p,'audio-1','back')).toBe(p);});
 it('permite deshacer una posición al aplicar el movimiento inverso',()=>{const p=base();expect(ids(reorderTrack(reorderTrack(p,'video-1','forward'),'video-1','backward'))).toEqual(ids(p));});
 it('ignora operaciones desconocidas en tiempo de ejecución',()=>{const p=base();expect(reorderTrack(p,'video-1','otro' as TrackOrderMove)).toBe(p);});
});
