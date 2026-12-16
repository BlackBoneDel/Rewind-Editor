import type {Project} from './project';
import type {AnimatedProperty,Keyframe} from './animation';

export type EntranceEffect = 'fade'|'left'|'right'|'up'|'down'|'zoom';
export const ENTRANCE_EFFECTS:ReadonlyArray<{id:EntranceEffect;name:string}>=Object.freeze([
  {id:'fade',name:'Aparecer'}, {id:'left',name:'Desde la izquierda'}, {id:'right',name:'Desde la derecha'},
  {id:'up',name:'Desde arriba'}, {id:'down',name:'Desde abajo'}, {id:'zoom',name:'Acercar'},
]);
export interface EntranceDefinition {property:AnimatedProperty;keys:Keyframe[];duration:number}
/** Crea dos claves de contenido; nunca sustituye una animación existente. */
export function entranceDefinition(project:Project,id:string,effect:EntranceEffect,seconds:number,distance:number):EntranceDefinition|null {
  const clip=project.clips.find(c=>c.id===id),track=project.tracks.find(t=>t.id===clip?.trackId);
  if(!clip || clip.kind==='audio' || !track || track.locked || !ENTRANCE_EFFECTS.some(item=>item.id===effect) || !Number.isFinite(seconds) || seconds<=0 || !Number.isFinite(clip.duration) || clip.duration<=0)return null;
  const property:AnimatedProperty=effect==='fade'?'opacity':effect==='zoom'?'scale':effect==='left'||effect==='right'?'x':'y';
  if(clip.keyframes?.[property]?.length)return null;
  const duration=Math.min(seconds,clip.duration),first=clip.offset,last=first+duration;
  if(!Number.isFinite(first)||first<0||!Number.isFinite(last)||last<=first)return null;
  const end=clip[property];let start=end;
  if(effect==='fade')start=0;
  else if(effect==='zoom')start=end*.5;
  else {if(!Number.isFinite(distance)||distance<=0||distance>10000)return null;start=end+(effect==='left'||effect==='up'?-distance:distance);}
  if(!Number.isFinite(start)||!Number.isFinite(end)||(property==='scale'&&(start<=0||end<=0))||(property==='opacity'&&(end<0||end>1)))return null;
  return {property,keys:[{at:first,value:start},{at:last,value:end}],duration};
}
export function applyEntrance(project:Project,id:string,effect:EntranceEffect,seconds:number,distance:number):Project {
  const definition=entranceDefinition(project,id,effect,seconds,distance);if(!definition)return project;
  return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,[definition.property]:definition.keys}}:c)};
}
