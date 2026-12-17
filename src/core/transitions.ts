import type {Clip, Project} from './project';
import {visualClipsInPaintOrder} from './clip-order';

export interface DissolveCandidate {lowerId:string; duration:number}
/**
 * Busca un único clip visual inferior que termine durante el clip superior.
 * No se cambian tiempos ni audio; la mezcla queda como claves de opacidad editables.
 */
export function dissolveCandidate(project:Project,id:string):DissolveCandidate|null {
  const upper=project.clips.find(c=>c.id===id);
  if(!upper || (upper.kind!=='image'&&upper.kind!=='video') || upper.opacity!==1 || upper.wipe || upper.keyframes?.opacity?.length)return null;
  const upperIndex=project.tracks.findIndex(t=>t.id===upper.trackId);
  if(upperIndex<0 || project.tracks[upperIndex].locked || project.tracks[upperIndex].hidden)return null;
  const rank=new Map(visualClipsInPaintOrder(project).map((clip,index)=>[clip.id,index]));
  const upperRank=rank.get(upper.id);if(upperRank===undefined)return null;
  const upperEnd=upper.start+upper.duration;
  if(!Number.isFinite(upper.start)||!Number.isFinite(upperEnd)||!Number.isFinite(upper.offset))return null;
  const candidates:Clip[]=project.clips.filter(c=>{
    if((c.kind!=='image'&&c.kind!=='video') || c.opacity!==1 || c.wipe || c.keyframes?.opacity?.length)return false;
    const index=project.tracks.findIndex(t=>t.id===c.trackId);
    const end=c.start+c.duration;
    return index>=0 && c.trackId!==upper.trackId && (rank.get(c.id)??Infinity)<upperRank && !project.tracks[index].hidden && Number.isFinite(c.start) && Number.isFinite(end) && c.start<=upper.start && end>upper.start && end<upperEnd;
  });
  if(candidates.length!==1)return null;
  const duration=candidates[0].start+candidates[0].duration-upper.start;
  if(!Number.isFinite(duration) || !(duration>0) || !(upper.offset+duration>upper.offset))return null;
  // Otro clip en la misma pista o por debajo podría tapar el resultado esperado.
  const end=upper.start+duration;
  if(project.clips.some(c=>{
    if(c.id===upper.id || c.id===candidates[0].id || (c.kind!=='image'&&c.kind!=='video'&&c.kind!=='text'))return false;
    const index=project.tracks.findIndex(t=>t.id===c.trackId);
    return index>=0 && ((rank.get(c.id)??Infinity)<upperRank || c.trackId===upper.trackId) && !project.tracks[index].hidden && c.start<end && c.start+c.duration>upper.start;
  }))return null;
  return {lowerId:candidates[0].id,duration};
}

/** Aplica un fundido limitado al solapamiento, sin tocar el clip inferior. */
export function addDissolve(project:Project,id:string,seconds?:number):Project {
  const candidate=dissolveCandidate(project,id),clip=project.clips.find(c=>c.id===id);if(!candidate||!clip||(seconds!==undefined&&(!Number.isFinite(seconds)||seconds<=0)))return project;
  const duration=seconds===undefined?candidate.duration:Math.min(seconds,candidate.duration),end=clip.offset+duration;if(!Number.isFinite(end)||end<=clip.offset)return project;
  return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,opacity:[{at:c.offset,value:0},{at:end,value:1}]}}:c)};
}
