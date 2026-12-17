import type {Project} from './project';
import type {AnimatedProperty,Keyframe} from './animation';

export type ExitEffect='fade'|'left'|'right'|'up'|'down'|'zoom';
export const EXIT_EFFECTS:ReadonlyArray<{id:ExitEffect;name:string}>=[
 {id:'fade',name:'Desaparecer'},{id:'left',name:'Hacia la izquierda'},{id:'right',name:'Hacia la derecha'},
 {id:'up',name:'Hacia arriba'},{id:'down',name:'Hacia abajo'},{id:'zoom',name:'Alejar'},
];
export interface ExitDefinition {property:AnimatedProperty;keys:Keyframe[];duration:number}
/** Animación al final del clip, en tiempo de contenido; nunca sustituye claves existentes. */
export function exitDefinition(project:Project,id:string,effect:ExitEffect,seconds:number,distance:number):ExitDefinition|null {
 const clip=project.clips.find(c=>c.id===id),track=project.tracks.find(t=>t.id===clip?.trackId);
 if(!clip||clip.kind==='audio'||!track||track.locked||!EXIT_EFFECTS.some(item=>item.id===effect)||!Number.isFinite(seconds)||seconds<=0||!Number.isFinite(clip.duration)||clip.duration<=0)return null;
 const property:AnimatedProperty=effect==='fade'?'opacity':effect==='zoom'?'scale':effect==='left'||effect==='right'?'x':'y';
 if(clip.keyframes?.[property]?.length)return null;
 const duration=Math.min(seconds,clip.duration),first=clip.offset+clip.duration-duration,last=clip.offset+clip.duration;
 if(!Number.isFinite(first)||first<0||!Number.isFinite(last)||last<=first)return null;
 const start=clip[property];let end=start;
 if(effect==='fade')end=0;else if(effect==='zoom')end=start*.5;else{if(!Number.isFinite(distance)||distance<=0||distance>10000)return null;end=start+(effect==='left'||effect==='up'?-distance:distance);}
 if(!Number.isFinite(start)||!Number.isFinite(end)||((property==='x'||property==='y')&&end===start)||(property==='scale'&&(start<=0||end<=0))||(property==='opacity'&&(start<0||start>1)))return null;
 return {property,keys:[{at:first,value:start},{at:last,value:end}],duration};
}
export function applyExit(project:Project,id:string,effect:ExitEffect,seconds:number,distance:number):Project {
 const definition=exitDefinition(project,id,effect,seconds,distance);if(!definition)return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,[definition.property]:definition.keys}}:c)};
}
