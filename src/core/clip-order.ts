import type {Clip, Project} from './project';
import type {TrackOrderMove} from './track-order';

/** Orden de pintura, del fondo al frente. El audio no participa en la composición. */
export function visualClipsInPaintOrder(project:Project):Clip[] {
 const groups=new Map<string,Clip[]>();
 for(const clip of project.clips){if(clip.kind==='audio')continue;const group=groups.get(clip.trackId);if(group)group.push(clip);else groups.set(clip.trackId,[clip]);}
 const base:Clip[]=[];for(let i=project.tracks.length-1;i>=0;i--)for(const clip of groups.get(project.tracks[i].id)??[])base.push(clip);
 if(!project.layerOrder?.length)return base;
 const byId=new Map(base.map(c=>[c.id,c])),ordered=project.layerOrder.map(id=>byId.get(id)).filter((clip):clip is Clip=>!!clip);
 if(!ordered.length)return base;
 const known=new Set(ordered.map(c=>c.id)),after=new Map<string,Clip[]>(),before:Clip[]=[];
 let anchor:string|null=null;
 for(const clip of base){if(known.has(clip.id)){anchor=clip.id;continue;}if(anchor===null)before.push(clip);else{const group=after.get(anchor);if(group)group.push(clip);else after.set(anchor,[clip]);}}
 const result=before.slice();for(const clip of ordered){result.push(clip);for(const extra of after.get(clip.id)??[])result.push(extra);}return result;
}

/** Reordena solo el clip seleccionado; no modifica pistas ni otros clips. */
export function reorderClip(project:Project,id:string,move:TrackOrderMove):Project {
 const clip=project.clips.find(c=>c.id===id),track=project.tracks.find(t=>t.id===clip?.trackId);
 if(!clip||clip.kind==='audio'||!track||track.locked)return project;
 const order=visualClipsInPaintOrder(project),index=order.findIndex(c=>c.id===id);
 if(index<0)return project;
 const destination=move==='front'?order.length-1:move==='back'?0:move==='forward'?Math.min(order.length-1,index+1):move==='backward'?Math.max(0,index-1):index;
 if(destination===index)return project;
 order.splice(index,1);order.splice(destination,0,clip);
 return {...project,layerOrder:order.map(c=>c.id)};
}
/** Restaura el orden que determina la posición de cada pista. */
export function resetClipOrder(project:Project):Project {
 return project.layerOrder===undefined?project:{...project,layerOrder:undefined};
}
