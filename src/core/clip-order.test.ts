import {describe,expect,it} from 'vitest';
import {demoProject,projectValid,splitClip,duplicateClip,type Project} from './project';
import {reorderClip,resetClipOrder,visualClipsInPaintOrder} from './clip-order';
import {reorderTrack} from './track-order';
import {dissolveCandidate} from './transitions';

function project():Project {const p=demoProject(),image=p.clips[0];p.clips.push({...image,id:'second',name:'Segundo'}, {...image,id:'third',name:'Tercero'});return p;}
const ids=(p:Project)=>visualClipsInPaintOrder(p).map(c=>c.id);
describe('orden individual de clips',()=>{
 it('conserva el orden anterior de pistas y clips sin datos nuevos',()=>expect(ids(project())).toEqual(['demo-clip','second','third','demo-title']));
 it('mueve un solo clip hacia adelante y atrás sin modificar los demás',()=>{const p=project(),original=structuredClone(p),front=reorderClip(p,'demo-clip','forward');expect(ids(front)).toEqual(['second','demo-clip','third','demo-title']);expect(p).toEqual(original);expect(front.tracks).toBe(p.tracks);expect(front.clips).toBe(p.clips);expect(ids(reorderClip(front,'demo-clip','backward'))).toEqual(ids(p));});
 it('permite enviar al frente y al fondo atravesando pistas',()=>{const p=project(),front=reorderClip(p,'demo-clip','front');expect(ids(front)).toEqual(['second','third','demo-title','demo-clip']);const back=reorderClip(front,'demo-clip','back');expect(ids(back)).toEqual(ids(p));expect(projectValid(JSON.parse(JSON.stringify(front)))).toBe(true);});
 it('no edita clips bloqueados, desconocidos o de audio',()=>{const p=project();p.tracks[1].locked=true;expect(reorderClip(p,'demo-clip','front')).toBe(p);p.clips.push({...p.clips[0],id:'audio',kind:'audio',trackId:'audio-1'});expect(reorderClip(p,'audio','front')).toBe(p);expect(reorderClip(p,'ausente','front')).toBe(p);});
 it('no crea cambios si ya está en el extremo o la operación es desconocida',()=>{const p=project();expect(reorderClip(p,'demo-title','front')).toBe(p);expect(reorderClip(p,'demo-clip','back')).toBe(p);expect(reorderClip(p,'demo-clip','mal' as never)).toBe(p);});
 it('conserva el orden personalizado y añade clips nuevos junto al anterior de su pista',()=>{const p=reorderClip(project(),'demo-clip','front');p.clips.push({...p.clips[0],id:'new'});expect(ids(p)).toEqual(['second','third','new','demo-title','demo-clip']);expect(projectValid(p)).toBe(true);});
 it('acepta referencias antiguas al borrar y restablece el orden por pista',()=>{const p=reorderClip(project(),'demo-clip','front');p.clips=p.clips.filter(c=>c.id!=='third');expect(projectValid(p)).toBe(true);expect(ids(p)).toEqual(['second','demo-title','demo-clip']);const reset=resetClipOrder(p);expect(ids(reset)).toEqual(['demo-clip','second','demo-title']);expect(resetClipOrder(reset)).toBe(reset);});
 it('sitúa piezas divididas y duplicados sin perder clips ni referencias',()=>{const p=reorderClip(project(),'demo-clip','front'),split=splitClip(p,'demo-clip',2),copy=duplicateClip(split,'second');const result=ids(copy);expect(new Set(result).size).toBe(copy.clips.length);expect(result).toHaveLength(copy.clips.length);expect(projectValid(copy)).toBe(true);});
 it('no reordena pistas mientras existe orden individual',()=>{const p=reorderClip(project(),'demo-clip','front');expect(reorderTrack(p,'video-1','front')).toBe(p);expect(reorderTrack(resetClipOrder(p),'video-1','front')).not.toBe(p);});
 it.each([null,{},'x',[1],['x','x'],new Array(1)])('rechaza orden corrupto %s',order=>{const p=project() as unknown as {layerOrder:unknown};p.layerOrder=order;expect(projectValid(p)).toBe(false);});
 it('selecciona transiciones por el orden visual efectivo',()=>{const p=project();p.clips=p.clips.filter(c=>c.id==='demo-clip');p.clips[0].duration=3;p.clips.push({...p.clips[0],id:'upper',trackId:'upper-track',start:1,duration:4});p.tracks.unshift({id:'upper-track',name:'Superior',kind:'video',hidden:false,muted:false,locked:false});expect(dissolveCandidate(p,'upper')?.lowerId).toBe('demo-clip');const moved=reorderClip(p,'upper','back');expect(dissolveCandidate(moved,'upper')).toBeNull();expect(dissolveCandidate(moved,'demo-clip')).toBeNull();});
});
it('puede crear una transición cuando el orden individual pone el clip superior delante de otra pista',()=>{
 const p=project();p.clips=p.clips.filter(c=>c.id==='demo-clip');p.clips[0].duration=3;p.clips.push({...p.clips[0],id:'upper',trackId:'upper-track',start:1,duration:4});p.tracks.push({id:'upper-track',name:'Fondo',kind:'video',hidden:false,muted:false,locked:false});
 expect(dissolveCandidate(p,'upper')).toBeNull();const moved=reorderClip(p,'upper','front');expect(dissolveCandidate(moved,'upper')?.lowerId).toBe('demo-clip');
});
it('mantiene audio fuera del orden visual',()=>{const p=project();p.clips.push({...p.clips[0],id:'audio',kind:'audio',trackId:'audio-1'});expect(ids(p)).not.toContain('audio');});
it('usa el orden anterior si todas las referencias están caducadas',()=>{const p=project();p.layerOrder=['eliminado'];expect(ids(p)).toEqual(['demo-clip','second','third','demo-title']);});
it('avanza y retrocede una capa sin saltar otros clips',()=>{const p=project();expect(ids(reorderClip(p,'third','backward'))).toEqual(['demo-clip','third','second','demo-title']);expect(ids(reorderClip(p,'second','forward'))).toEqual(['demo-clip','third','second','demo-title']);});
