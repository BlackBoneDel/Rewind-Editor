import type {AnimatedProperty,Keyframe} from './animation';
import type {Project} from './project';
import {dissolveCandidate} from './transitions';

export type CoverDirection='left'|'right'|'up'|'down';
export const COVER_DIRECTIONS:ReadonlyArray<{id:CoverDirection;name:string}>=[
 {id:'left',name:'Desde la izquierda'},{id:'right',name:'Desde la derecha'},
 {id:'up',name:'Desde arriba'},{id:'down',name:'Desde abajo'},
];
export interface CoverDefinition {property:Extract<AnimatedProperty,'x'|'y'>;keys:Keyframe[];duration:number}
/** Desplaza únicamente el clip frontal: no es un empuje del clip inferior. */
export function coverDefinition(project:Project,id:string,direction:CoverDirection,seconds:number):CoverDefinition|null {
 const candidate=dissolveCandidate(project,id),clip=project.clips.find(c=>c.id===id);
 if(!candidate||!clip||!COVER_DIRECTIONS.some(item=>item.id===direction)||!Number.isFinite(seconds)||seconds<=0)return null;
 const property=direction==='left'||direction==='right'?'x':'y';
 // Una escala o rotación animada impediría garantizar que el clip comience fuera del lienzo.
 if(clip.keyframes?.[property]?.length||clip.keyframes?.scale?.length||clip.keyframes?.rotation?.length)return null;
 const {width,height}=project,angle=clip.rotation*Math.PI/180,cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
 if(!Number.isFinite(width)||width<=0||!Number.isFinite(height)||height<=0||!Number.isFinite(clip.scale)||clip.scale<=0||!Number.isFinite(angle))return null;
 const extent=(property==='x'?width*cos+height*sin:width*sin+height*cos)*clip.scale;
 const canvas=property==='x'?width:height,side=direction==='left'||direction==='up'?-1:1,end=clip[property];
 // La caja del medio cabe dentro de la caja transformada del lienzo; alejarla una unidad adicional evita bordes residuales.
 const offscreen=side*(canvas/2+extent/2+1),start=side<0?Math.min(offscreen,end-1):Math.max(offscreen,end+1);
 const duration=Math.min(seconds,candidate.duration),at=clip.offset,last=at+duration;
 if(!Number.isFinite(start)||!Number.isFinite(end)||(side<0?start>=end:start<=end)||!Number.isFinite(at)||at<0||!Number.isFinite(last)||last<=at)return null;
 return {property,duration,keys:[{at,value:start},{at:last,value:end}]};
}
export function addCover(project:Project,id:string,direction:CoverDirection,seconds:number):Project {
 const definition=coverDefinition(project,id,direction,seconds);if(!definition)return project;
 return {...project,clips:project.clips.map(clip=>clip.id===id?{...clip,keyframes:{...clip.keyframes,[definition.property]:definition.keys}}:clip)};
}
