import {contentTime} from './animation';
import type {Clip,Project} from './project';
import {dissolveCandidate} from './transitions';

export type WipeKind='left'|'right'|'down'|'up'|'horizontal-center'|'vertical-center'|'box-center'|'diag-tl'|'diag-tr'|'diag-bl'|'diag-br'|'iris-center'|'iris-tl'|'iris-tr'|'iris-bl'|'iris-br';
export interface Wipe {kind:WipeKind;at:number;duration:number}
export interface RevealRect {x:number;y:number;width:number;height:number}
export const WIPE_KINDS:ReadonlyArray<{id:WipeKind;name:string}>=[
 {id:'left',name:'De izquierda a derecha'},{id:'right',name:'De derecha a izquierda'},
 {id:'down',name:'De arriba abajo'},{id:'up',name:'De abajo arriba'},
 {id:'horizontal-center',name:'Desde el centro horizontal'},{id:'vertical-center',name:'Desde el centro vertical'},
 {id:'box-center',name:'Rectángulo desde el centro'},
 {id:'diag-tl',name:'Diagonal desde arriba izquierda'},{id:'diag-tr',name:'Diagonal desde arriba derecha'},
 {id:'diag-bl',name:'Diagonal desde abajo izquierda'},{id:'diag-br',name:'Diagonal desde abajo derecha'},
 {id:'iris-center',name:'Iris desde el centro'},{id:'iris-tl',name:'Iris desde arriba izquierda'},
 {id:'iris-tr',name:'Iris desde arriba derecha'},{id:'iris-bl',name:'Iris desde abajo izquierda'},
 {id:'iris-br',name:'Iris desde abajo derecha'},
];
export function wipeValid(value:unknown):value is Wipe {
 if(!value || typeof value!=='object' || Array.isArray(value))return false;
 const w=value as Wipe;
 return WIPE_KINDS.some(k=>k.id===w.kind) && typeof w.at==='number' && Number.isFinite(w.at) && w.at>=0 && typeof w.duration==='number' && Number.isFinite(w.duration) && w.duration>0 && Number.isFinite(w.at+w.duration) && w.at+w.duration>w.at;
}
export interface RevealPoint {x:number;y:number}
export type RevealShape={type:'rect';rect:RevealRect}|{type:'polygon';points:RevealPoint[]}|{type:'ellipse';x:number;y:number;radius:number};
/** La máscara usa coordenadas locales normalizadas y tiempo de contenido. */
export function wipeShape(clip:Clip,time:number):RevealShape|null {
 const w=clip.wipe;if(!w || !wipeValid(w) || !Number.isFinite(time))return null;
 const p=Math.max(0,Math.min(1,(contentTime(clip,time)-w.at)/w.duration));
 let rect:RevealRect|undefined;
 switch(w.kind){
  case 'left':rect={x:0,y:0,width:p,height:1};break;
  case 'right':rect={x:1-p,y:0,width:p,height:1};break;
  case 'down':rect={x:0,y:0,width:1,height:p};break;
  case 'up':rect={x:0,y:1-p,width:1,height:p};break;
  case 'horizontal-center':rect={x:(1-p)/2,y:0,width:p,height:1};break;
  case 'vertical-center':rect={x:0,y:(1-p)/2,width:1,height:p};break;
  case 'box-center':rect={x:(1-p)/2,y:(1-p)/2,width:p,height:p};break;
 }
 if(rect)return {type:'rect',rect};
 if(w.kind.startsWith('iris-')){const center=w.kind==='iris-center';return {type:'ellipse',x:center ? .5 : w.kind==='iris-tr'||w.kind==='iris-br'?1:0,y:center ? .5 : w.kind==='iris-bl'||w.kind==='iris-br'?1:0,radius:Math.SQRT2*p*(center ? .5 : 1)};}
 // Recorta el cuadrado con el semiplano x+y <= 2p, luego refleja la esquina.
 const square:RevealPoint[]=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],points:RevealPoint[]=[];
 for(let i=0;i<square.length;i++){
  const a=square[i],b=square[(i+1)%square.length],da=a.x+a.y-2*p,db=b.x+b.y-2*p;
  if(da<=0)points.push(a);
  if((da<0&&db>0)||(da>0&&db<0)){const t=da/(da-db);points.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
 }
 // Un polígono vacío no es clip-path válido; tres puntos coincidentes ocultan todo.
 if(points.length<3)points.splice(0,points.length,{x:0,y:0},{x:0,y:0},{x:0,y:0});
 const flipX=w.kind==='diag-tr'||w.kind==='diag-br',flipY=w.kind==='diag-bl'||w.kind==='diag-br';
 return {type:'polygon',points:points.map(point=>({x:flipX?1-point.x:point.x,y:flipY?1-point.y:point.y}))};
}
/** Rectángulos de los barridos rectilíneos, conservado para consumidores existentes. */
export function wipeRect(clip:Clip,time:number):RevealRect|null {
 const shape=wipeShape(clip,time);return shape?.type==='rect'?shape.rect:null;
}
export function wipeClipPath(clip:Clip,time:number):string|undefined {
 const shape=wipeShape(clip,time);if(!shape)return undefined;
 if(shape.type==='ellipse')return `ellipse(${shape.radius*100}% ${shape.radius*100}% at ${shape.x*100}% ${shape.y*100}%)`;
 if(shape.type==='polygon')return `polygon(${shape.points.map(point=>`${point.x*100}% ${point.y*100}%`).join(', ')})`;
 const r=shape.rect;return `inset(${r.y*100}% ${(1-r.x-r.width)*100}% ${(1-r.y-r.height)*100}% ${r.x*100}%)`;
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
