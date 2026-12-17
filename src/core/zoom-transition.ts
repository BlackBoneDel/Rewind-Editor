import type {Keyframe} from './animation';
import type {Project} from './project';
import {dissolveCandidate} from './transitions';

export type ZoomTransitionKind='in'|'out';
export const ZOOM_TRANSITIONS:ReadonlyArray<{id:ZoomTransitionKind;name:string}>=[{id:'in',name:'Acercar y disolver'},{id:'out',name:'Alejar y disolver'}];
export interface ZoomTransitionDefinition {duration:number;scale:Keyframe[];opacity:Keyframe[]}
/** El frontal cambia escala y opacidad sin alterar al clip inferior ni el audio. */
export function zoomTransitionDefinition(project:Project,id:string,kind:ZoomTransitionKind,seconds:number):ZoomTransitionDefinition|null {
 const candidate=dissolveCandidate(project,id),clip=project.clips.find(c=>c.id===id);
 if(!candidate||!clip||!ZOOM_TRANSITIONS.some(item=>item.id===kind)||!Number.isFinite(seconds)||seconds<=0||clip.keyframes?.scale?.length)return null;
 const duration=Math.min(seconds,candidate.duration),first=clip.offset,last=first+duration,end=clip.scale,start=end*(kind==='in'?.5:2);
 if(!Number.isFinite(first)||first<0||!Number.isFinite(last)||last<=first||!Number.isFinite(end)||end<=0||!Number.isFinite(start)||start<=0||start===end)return null;
 return {duration,scale:[{at:first,value:start},{at:last,value:end}],opacity:[{at:first,value:0},{at:last,value:1}]};
}
export function addZoomTransition(project:Project,id:string,kind:ZoomTransitionKind,seconds:number):Project {
 const definition=zoomTransitionDefinition(project,id,kind,seconds);if(!definition)return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,scale:definition.scale,opacity:definition.opacity}}:c)};
}
