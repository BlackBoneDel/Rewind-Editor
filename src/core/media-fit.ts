import type {Project} from './project';
export type MediaFit='contain'|'cover';
export interface MediaGeometry {sx:number;sy:number;sw:number;sh:number;dx:number;dy:number;dw:number;dh:number}
/** Rectángulos de fuente y destino centrados, equivalentes a object-fit del visor. */
export function mediaGeometry(sourceWidth:number,sourceHeight:number,width:number,height:number,fit:MediaFit):MediaGeometry|null {
 if(![sourceWidth,sourceHeight,width,height].every(n=>Number.isFinite(n)&&n>0)||(fit!=='contain'&&fit!=='cover'))return null;
 const scale=fit==='cover'?Math.max(width/sourceWidth,height/sourceHeight):Math.min(width/sourceWidth,height/sourceHeight);
 if(!Number.isFinite(scale)||scale<=0)return null;
 if(fit==='cover'){
  const sw=Math.min(sourceWidth,width/scale),sh=Math.min(sourceHeight,height/scale),sx=(sourceWidth-sw)/2,sy=(sourceHeight-sh)/2;
  if(![sx,sy,sw,sh].every(Number.isFinite)||sw<=0||sh<=0)return null;
  return {sx,sy,sw,sh,dx:-width/2,dy:-height/2,dw:width,dh:height};
 }
 const dw=sourceWidth*scale,dh=sourceHeight*scale;if(!Number.isFinite(dw)||!Number.isFinite(dh)||dw<=0||dh<=0)return null;
 return {sx:0,sy:0,sw:sourceWidth,sh:sourceHeight,dx:-dw/2,dy:-dh/2,dw,dh};
}
/** No cambia otros atributos ni habilita la edición de pistas bloqueadas. */
export function setMediaFit(project:Project,id:string,fit:MediaFit):Project {
 const clip=project.clips.find(c=>c.id===id);if(!clip||(clip.kind!=='image'&&clip.kind!=='video')||(fit!=='contain'&&fit!=='cover')||project.tracks.find(t=>t.id===clip.trackId)?.locked||(clip.fit??'contain')===fit)return project;
 return {...project,clips:project.clips.map(c=>{if(c.id!==id)return c;if(fit==='cover')return {...c,fit};const {fit:_,...rest}=c;return rest;})};
}
