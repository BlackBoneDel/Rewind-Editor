import type {Keyframe} from './animation';
import type {Project} from './project';
import {dissolveCandidate} from './transitions';

export type SpinTransitionKind='clockwise'|'counterclockwise';
export const SPIN_TRANSITIONS:ReadonlyArray<{id:SpinTransitionKind;name:string}>=[{id:'clockwise',name:'Sentido horario'},{id:'counterclockwise',name:'Sentido antihorario'}];
export interface SpinTransitionDefinition {duration:number;rotation:Keyframe[];opacity:Keyframe[]}
/** El frontal gira media vuelta mientras aparece, sin alterar al inferior ni el audio. */
export function spinTransitionDefinition(project:Project,id:string,kind:SpinTransitionKind,seconds:number):SpinTransitionDefinition|null {
 const candidate=dissolveCandidate(project,id),clip=project.clips.find(c=>c.id===id);
 if(!candidate||!clip||!SPIN_TRANSITIONS.some(item=>item.id===kind)||!Number.isFinite(seconds)||seconds<=0||clip.keyframes?.rotation?.length)return null;
 const duration=Math.min(seconds,candidate.duration),first=clip.offset,last=first+duration,end=clip.rotation,start=end+(kind==='clockwise'?-180:180);
 if(!Number.isFinite(first)||first<0||!Number.isFinite(last)||last<=first||!Number.isFinite(end)||!Number.isFinite(start)||start===end)return null;
 return {duration,rotation:[{at:first,value:start},{at:last,value:end}],opacity:[{at:first,value:0},{at:last,value:1}]};
}
export function addSpinTransition(project:Project,id:string,kind:SpinTransitionKind,seconds:number):Project {
 const definition=spinTransitionDefinition(project,id,kind,seconds);if(!definition)return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,rotation:definition.rotation,opacity:definition.opacity}}:c)};
}
