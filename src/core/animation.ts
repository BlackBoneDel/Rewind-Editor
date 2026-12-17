import type { Clip, Project } from './project';

/** Keyframe positions are in source/content seconds, not timeline seconds. */
export type AnimatedProperty = 'x' | 'y' | 'scale' | 'rotation' | 'opacity' | 'volume';
export interface Keyframe { at: number; value: number }
export type KeyframeMap = Partial<Record<AnimatedProperty, Keyframe[]>>;
export const ANIMATED_PROPERTIES: AnimatedProperty[] = ['x', 'y', 'scale', 'rotation', 'opacity', 'volume'];
const EPSILON = 1e-7;
const validValue = (property: AnimatedProperty, value: number) => Number.isFinite(value) && (property !== 'scale' || value > 0) && ((property !== 'opacity' && property !== 'volume') || (value >= 0 && value <= 1));

export function contentTime(clip: Clip, timelineTime: number): number {
  return clip.offset + Math.max(0, Math.min(clip.duration, timelineTime - clip.start));
}
export function animatedValue(clip: Clip, property: AnimatedProperty, timelineTime: number): number {
  const keys = clip.keyframes?.[property];
  if (!keys?.length) return clip[property];
  const at = contentTime(clip, timelineTime);
  if (at <= keys[0].at) return keys[0].value;
  const last = keys[keys.length - 1];
  if (at >= last.at) return last.value;
  let low=1,high=keys.length-1;
  while(low<high){const mid=(low+high)>>>1;if(keys[mid].at<at)low=mid+1;else high=mid;}
  const before=keys[low-1],after=keys[low],progress=(at-before.at)/(after.at-before.at);
  return before.value+(after.value-before.value)*progress;
}
export function resolveClipAt(clip: Clip, timelineTime: number): Clip {
  if (!clip.keyframes) return clip;
  return { ...clip, x: animatedValue(clip,'x',timelineTime), y: animatedValue(clip,'y',timelineTime), scale: animatedValue(clip,'scale',timelineTime), rotation: animatedValue(clip,'rotation',timelineTime), opacity: animatedValue(clip,'opacity',timelineTime), volume: animatedValue(clip,'volume',timelineTime) };
}
export function keyAt(clip: Clip, property: AnimatedProperty, timelineTime: number): Keyframe | undefined {
  if (!Number.isFinite(timelineTime) || timelineTime < clip.start-EPSILON || timelineTime > clip.start+clip.duration+EPSILON) return undefined;
  const at = contentTime(clip, timelineTime);
  return clip.keyframes?.[property]?.find(key => Math.abs(key.at - at) < EPSILON);
}
export function setKeyframe(project: Project, id: string, property: AnimatedProperty, timelineTime: number, value?: number): Project {
  const clip = project.clips.find(c => c.id === id);
  if (!clip || !ANIMATED_PROPERTIES.includes(property) || !Number.isFinite(timelineTime) || (value !== undefined && !validValue(property,value)) || project.tracks.find(t => t.id === clip.trackId)?.locked || timelineTime < clip.start - EPSILON || timelineTime > clip.start + clip.duration + EPSILON) return project;
  const at = contentTime(clip, timelineTime);
  const keys = [...(clip.keyframes?.[property] || []).filter(key => Math.abs(key.at - at) >= EPSILON), { at, value: value ?? animatedValue(clip, property, timelineTime) }].sort((a,b) => a.at - b.at);
  return { ...project, clips: project.clips.map(c => c.id === id ? { ...c, keyframes: { ...c.keyframes, [property]: keys } } : c) };
}
export function removeKeyframe(project: Project, id: string, property: AnimatedProperty, timelineTime: number): Project {
  const clip = project.clips.find(c => c.id === id);
  if (!clip || project.tracks.find(t => t.id === clip.trackId)?.locked || !keyAt(clip,property,timelineTime)) return project;
  const at = contentTime(clip,timelineTime);
  const keys = clip.keyframes![property]!.filter(key => Math.abs(key.at-at) >= EPSILON);
  return { ...project, clips: project.clips.map(c => c.id === id ? { ...c, keyframes: { ...c.keyframes, [property]: keys } } : c) };
}
/** Fundido lineal ajustable, limitado a media duración sin sustituir claves existentes. */
export function addOpacityFades(project:Project,id:string,seconds=1):Project {
  const clip=project.clips.find(c=>c.id===id);
  if(!clip || !Number.isFinite(seconds) || seconds<=0 || clip.kind==='audio' || project.tracks.find(t=>t.id===clip.trackId)?.locked || clip.keyframes?.opacity?.length)return project;
  const first=clip.offset,last=clip.offset+clip.duration,fade=Math.min(seconds,clip.duration/2);
  const left=first+fade,right=seconds>=clip.duration/2?left:last-fade;
  if(!Number.isFinite(first)||!Number.isFinite(last)||!(first<left && left<=right && right<last))return project;
  const keys:Keyframe[]=[{at:first,value:0},{at:left,value:clip.opacity}];
  if(right>left)keys.push({at:right,value:clip.opacity});
  keys.push({at:last,value:0});
  return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,opacity:keys}}:c)};
}
/** When animated, changing a control inserts/replaces a key at the playhead. */
export function changeAnimated(project: Project, id: string, property: AnimatedProperty, timelineTime: number, value: number): Project {
  const clip=project.clips.find(c => c.id === id);
  if (!clip || !ANIMATED_PROPERTIES.includes(property) || !Number.isFinite(timelineTime) || !validValue(property,value) || project.tracks.find(t => t.id === clip.trackId)?.locked) return project;
  if (clip.keyframes?.[property]?.length) return setKeyframe(project,id,property,timelineTime,value);
  return { ...project, clips: project.clips.map(c => c.id === id ? { ...c, [property]: value } : c) };
}

/** Fundidos de audio en tiempo de fuente. No reemplaza automatizaciones previas. */
export function addAudioFades(project:Project,id:string,seconds=1):Project {
 const clip=project.clips.find(c=>c.id===id);
 if(!clip||(clip.kind!=='audio'&&clip.kind!=='video')||!Number.isFinite(seconds)||seconds<=0||project.tracks.find(t=>t.id===clip.trackId)?.locked||clip.keyframes?.volume?.length)return project;
 const first=clip.offset,last=first+clip.duration,fade=Math.min(seconds,clip.duration/2),left=first+fade,right=seconds>=clip.duration/2?left:last-fade;
 if(!Number.isFinite(first)||first<0||!Number.isFinite(last)||!(first<left&&left<=right&&right<last))return project;
 const keys:Keyframe[]=[{at:first,value:0},{at:left,value:clip.volume}];if(right>left)keys.push({at:right,value:clip.volume});keys.push({at:last,value:0});
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,volume:keys}}:c)};
}
/** Eliminar solo las claves de volumen, sin cambiar el nivel base ni otras propiedades. */
export function clearAudioKeys(project:Project,id:string):Project {
 const clip=project.clips.find(c=>c.id===id);if(!clip||project.tracks.find(t=>t.id===clip.trackId)?.locked||!clip.keyframes?.volume?.length)return project;
 return {...project,clips:project.clips.map(c=>c.id===id?{...c,keyframes:{...c.keyframes,volume:[]}}:c)};
}
