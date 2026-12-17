import {MAX_TIMELINE_SECONDS,snap,type Clip,type Project} from './project';

/** Copia interna: no lee ni escribe el portapapeles del sistema. */
export function copyClip(project:Project,id:string):Clip|null {
 const clip=project.clips.find(c=>c.id===id);return clip?structuredClone(clip):null;
}
/** Inserta una copia en la pista original, sin mover ni eliminar otros clips. */
export function pasteClip(project:Project,clip:Clip,time:number,newId:string):Project {
 if(!Number.isFinite(time)||time<0||!newId||project.clips.some(c=>c.id===newId))return project;
 const track=project.tracks.find(t=>t.id===clip.trackId),kind=clip.kind==='text'?'text':clip.kind==='audio'?'audio':'video';
 if(!track||track.locked||track.kind!==kind)return project;
 if(clip.kind!=='text'&&!project.assets.some(asset=>asset.id===clip.assetId&&asset.kind===clip.kind))return project;
 const start=snap(time,project.fps);if(!Number.isFinite(start)||!Number.isFinite(clip.duration)||clip.duration<=0||start+clip.duration>MAX_TIMELINE_SECONDS)return project;
 const copy={...structuredClone(clip),id:newId,start},layerOrder=project.layerOrder?.slice();
 if(layerOrder&&clip.kind!=='audio'){const index=layerOrder.indexOf(clip.id);if(index>=0)layerOrder.splice(index+1,0,newId);else layerOrder.push(newId);}
 return {...project,clips:[...project.clips,copy],...(layerOrder?{layerOrder}:{})};
}
