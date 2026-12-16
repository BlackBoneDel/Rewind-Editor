import {contentTime} from './animation';
import type {Clip,Project} from './project';
import {dissolveCandidate} from './transitions';

export type WipeKind='left'|'right'|'down'|'up';
export interface Wipe {kind:WipeKind;at:number;duration:number}
export interface RevealRect {x:number;y:number;width:number;height:number}
export const WIPE_KINDS:ReadonlyArray<{id:WipeKind;name:string}>=[
 {id:'left',name:'De izquierda a derecha'},{id:'right',name:'De derecha a izquierda'},
 {id:'down',name:'De arriba abajo'},{id:'up',name:'De abajo arriba'},
];
export function wipeValid(value:unknown):value is Wipe {
 if(!value || typeof value!=='object' || Array.isArray(value))return false;
 const w=value as Wipe;
 return WIPE_KINDS.some(k=>k.id===w.kind) && typeof w.at==='number' && Number.isFinite(w.at) && w.at>=0 && typeof w.duration==='number' && Number.isFinite(w.duration) && w.duration>0 && Number.isFinite(w.at+w.duration) && w.at+w.duration>w.at;
}
/** Rectángulo en proporciones del lienzo, calculado en tiempo de contenido. */
export function wipeRect(clip:Clip,time:number):RevealRect|null {
 const w=clip.wipe;if(!w || !wipeValid(w) || !Number.isFinite(time))return null;
 const progress=Math.max(0,Math.min(1,(contentTime(clip,time)-w.at)/w.duration));
 if(w.kind==='left')return {x:0,y:0,width:progress,height:1};
 if(w.kind==='right')return {x:1-progress,y:0,width:progress,height:1};
 if(w.kind==='down')return {x:0,y:0,width:1,height:progress};
 return {x:0,y:1-progress,width:1,height:progress};
}
export function wipeClipPath(clip:Clip,time:number):string|undefined {
 const r=wipeRect(clip,time);return r?`inset(${r.y*100}% ${(1-r.x-r.width)*100}% ${(1-r.y-r.height)*100}% ${r.x*100}%)`:undefined;
}
/** Solo crea la transición para un cruce válido, sin modificar audio ni las claves. */
export function addWipe(project:Project,id:string,kind:WipeKind,seconds:number):Project {
 const candidate=dissolveCandidate(project,id),clip=project.clips.find(c=>c.id===id);
 if(!candidate||!clip||!Number.isFinite(seconds)||seconds<=0||!WIPE_KINDS.some(k=>k.id===kind))return project;
 const wipe:Wipe={kind,at:clip.offset,duration:Math.min(seconds,candidate.duration)};
 if(!wipeValid(wipe))return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,wipe}:c)};
}
export function removeWipe(project:Project,id:string):Project {
 const clip=project.clips.find(c=>c.id===id),track=project.tracks.find(t=>t.id===clip?.trackId);
 if(!clip?.wipe || !track || track.locked)return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,wipe:undefined}:c)};
}
