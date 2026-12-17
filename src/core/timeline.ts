import { clipEnd, snap, type Clip, type Project } from './project';

const EPSILON = 1e-7;
const editable = (p: Project, c: Clip) => !p.tracks.find(t => t.id === c.trackId)?.locked;
const same = (a:number,b:number) => Math.abs(a-b)<EPSILON;
/** Cambia de pista compatible sin desplazar el clip en el tiempo. */
export function moveClipToTrack(p:Project,id:string,trackId:string):Project {
  const clip=p.clips.find(c=>c.id===id),target=p.tracks.find(t=>t.id===trackId);
  if(!clip || !target || target.locked || !editable(p,clip) || clip.trackId===trackId)return p;
  const kind=clip.kind==='text'?'text':clip.kind==='audio'?'audio':'video';
  if(target.kind!==kind)return p;
  return {...p,clips:p.clips.map(c=>c.id===id?{...c,trackId}:c)};
}
/** Borde anterior o siguiente entre todas las pistas, sin repetir el borde actual. */
export function adjacentEdit(p:Project, time:number, direction:-1|1):number {
  if(!Number.isFinite(time))return time;
  let best=time, found=false;
  for(const clip of p.clips)for(const edge of [clip.start,clipEnd(clip)]){
    if(direction===1 ? edge<=time+EPSILON : edge>=time-EPSILON)continue;
    if(!found || (direction===1 ? edge<best : edge>best)){best=edge;found=true;}
  }
  return best;
}
/** Magnet snaps moving start OR end to nearby clip boundaries or the playhead. */
export function magneticPosition(p: Project, clip: Clip, rawStart: number, playhead: number, thresholdSeconds: number): number {
  const start=snap(rawStart,p.fps);
  const targets=[0,playhead,...(p.markers??[]),...p.clips.filter(c=>c.id!==clip.id).flatMap(c=>[c.start,clipEnd(c)])];
  let best=start, distance=thresholdSeconds+EPSILON;
  for(const target of targets) for(const anchor of [start,start+clip.duration]) {
    const delta=target-anchor;
    if(Math.abs(delta)<distance && start+delta>=0){ best=start+delta;distance=Math.abs(delta); }
  }
  return snap(best,p.fps);
}
export function magneticBoundary(p: Project, clip: Clip, rawTime: number, playhead: number, thresholdSeconds: number): number {
  const boundary=snap(rawTime,p.fps);
  const targets=[0,playhead,...(p.markers??[]),...p.clips.filter(c=>c.id!==clip.id).flatMap(c=>[c.start,clipEnd(c)])];
  let best=boundary,distance=thresholdSeconds+EPSILON;
  for(const target of targets){const delta=Math.abs(target-boundary);if(delta<distance){distance=delta;best=target;}}
  return snap(best,p.fps);
}
/** Left trim changes source offset, preserving which source frame occurs at every remaining time. */
export function trimLeft(p: Project, id: string, requestedStart: number): Project {
  const c=p.clips.find(x=>x.id===id);if(!c || !Number.isFinite(requestedStart) || !editable(p,c)) return p;
  const min=Math.max(0,c.start-c.offset), max=clipEnd(c)-1/p.fps;
  const start=Math.max(min,Math.min(max,snap(requestedStart,p.fps)));
  if(same(start,c.start))return p;
  return {...p,clips:p.clips.map(x=>x.id===id?{...x,start,duration:clipEnd(c)-start,offset:Math.max(0,c.offset+start-c.start)}:x)};
}
/** Only shifts subsequent clips on this track; returns null if overlap makes ripple ambiguous. */
export function trimRight(p: Project, id: string, requestedEnd: number, ripple=false): Project | null {
  const c=p.clips.find(x=>x.id===id);if(!c || !Number.isFinite(requestedEnd) || !editable(p,c))return p;
  const asset=p.assets.find(a=>a.id===c.assetId);
  const max=asset && (c.kind==='audio'||c.kind==='video') ? c.start+Math.max(0,asset.duration-c.offset) : Infinity;
  const end=Math.max(c.start+1/p.fps,Math.min(max,snap(requestedEnd,p.fps)));
  if(end>max+EPSILON)return p;
  const delta=end-clipEnd(c);if(same(delta,0))return p;
  if(ripple && p.clips.some(x=>x.id!==id && x.trackId===c.trackId && x.start<clipEnd(c)-EPSILON && clipEnd(x)>c.start+EPSILON)) return null;
  return {...p,clips:p.clips.map(x=>x.id===id?{...x,duration:end-c.start}:ripple && x.trackId===c.trackId && x.start>=clipEnd(c)-EPSILON?{...x,start:x.start+delta}:x)};
}
/** Cierra el hueco anterior desplazando juntos los clips de esa pista desde el seleccionado. */
export function closeGapBefore(p:Project, id:string):Project|null {
  const selected=p.clips.find(c=>c.id===id);
  if(!selected || !editable(p,selected))return p;
  let end=0;
  for(const clip of p.clips){
    if(clip.trackId!==selected.trackId || clip.start>=selected.start)continue;
    const previousEnd=clipEnd(clip);
    if(previousEnd>selected.start)return null;
    end=Math.max(end,previousEnd);
  }
  const gap=selected.start-end;
  if(gap<=0)return p;
  return {...p,clips:p.clips.map(clip=>clip.trackId===selected.trackId && clip.start>=selected.start
    ? {...clip,start:clip.start===selected.start?end:clip.start-gap}
    : clip)};
}
export function deleteClip(p: Project, id: string, ripple=false): Project | null {
  const c=p.clips.find(x=>x.id===id);if(!c || !editable(p,c))return p;
  if(ripple && p.clips.some(x=>x.id!==id && x.trackId===c.trackId && x.start<clipEnd(c)-EPSILON && clipEnd(x)>c.start+EPSILON))return null;
  return {...p,clips:p.clips.filter(x=>x.id!==id).map(x=>ripple && x.trackId===c.trackId && x.start>=clipEnd(c)-EPSILON?{...x,start:x.start-c.duration}:x)};
}
