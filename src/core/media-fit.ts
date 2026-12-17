import type {Project} from './project';
export type MediaFit='contain'|'cover';
export interface MediaGeometry {sx:number;sy:number;sw:number;sh:number;dx:number;dy:number;dw:number;dh:number}
/** Rectángulos equivalentes a object-fit/object-position del visor. La posición solo afecta a cover. */
export function mediaGeometry(sourceWidth:number,sourceHeight:number,width:number,height:number,fit:MediaFit,cropX=50,cropY=50):MediaGeometry|null {
 if(![sourceWidth,sourceHeight,width,height].every(n=>Number.isFinite(n)&&n>0)||(fit!=='contain'&&fit!=='cover')||![cropX,cropY].every(n=>Number.isFinite(n)&&n>=0&&n<=100))return null;
 const scale=fit==='cover'?Math.max(width/sourceWidth,height/sourceHeight):Math.min(width/sourceWidth,height/sourceHeight);
 if(!Number.isFinite(scale)||scale<=0)return null;
 if(fit==='cover'){
  const sw=Math.min(sourceWidth,width/scale),sh=Math.min(sourceHeight,height/scale),sx=(sourceWidth-sw)*cropX/100,sy=(sourceHeight-sh)*cropY/100;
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

/** Posición porcentual del recorte, conservada también si se cambia temporalmente a encajar. */
export function setCropPosition(project:Project,id:string,axis:'cropX'|'cropY',value:number):Project {
 const clip=project.clips.find(c=>c.id===id);
 if(!clip||(clip.kind!=='image'&&clip.kind!=='video')||(axis!=='cropX'&&axis!=='cropY')||!Number.isFinite(value)||value<0||value>100||project.tracks.find(t=>t.id===clip.trackId)?.locked||(clip[axis]??50)===value)return project;
 return {...project,clips:project.clips.map(c=>{if(c.id!==id)return c;const next={...c};if(value===50)delete next[axis];else next[axis]=value;return next;})};
}

/** Voltea solo medios visuales, conservando recorte y animaciones existentes. */
export function toggleMediaFlip(project:Project,id:string,axis:'flipX'|'flipY'):Project {
 const clip=project.clips.find(c=>c.id===id);if(!clip||(clip.kind!=='image'&&clip.kind!=='video')||(axis!=='flipX'&&axis!=='flipY')||project.tracks.find(t=>t.id===clip.trackId)?.locked)return project;
 return {...project,clips:project.clips.map(c=>{if(c.id!==id)return c;const next={...c};if(c[axis])delete next[axis];else next[axis]=true;return next;})};
}
