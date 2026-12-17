import type {Project} from './project';

/** Cambia el recurso de un único clip sin modificar su tiempo ni sus ajustes. */
export function replaceClipMedia(project:Project,id:string,assetId:string):Project {
 const clip=project.clips.find(c=>c.id===id),asset=project.assets.find(a=>a.id===assetId);
 if(!clip||clip.kind==='text'||!asset||asset.kind!==clip.kind||asset.unlinked||clip.assetId===asset.id||project.tracks.find(t=>t.id===clip.trackId)?.locked)return project;
 if((clip.kind==='video'||clip.kind==='audio')&&(!Number.isFinite(asset.duration)||clip.offset+clip.duration>asset.duration+1e-7))return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,assetId:asset.id,name:asset.name}:c)};
}
