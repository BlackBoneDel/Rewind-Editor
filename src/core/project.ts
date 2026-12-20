import type { MediaFit } from './media-fit';
import { wipeValid, type Wipe } from './wipe';
import { adjustmentsValid, type ColorAdjustments } from './effects';
import { ANIMATED_PROPERTIES, EASINGS, type Easing, type KeyframeMap } from './animation';
export type MediaKind = 'video' | 'audio' | 'image';
export type ClipKind = MediaKind | 'text';
export type TrackKind = 'video' | 'audio' | 'text';
export interface Asset { id: string; name: string; kind: MediaKind; duration: number; mime: string; size: number; width?: number; height?: number; demo?: boolean; sha256?: string; unlinked?: boolean }
export interface Clip { id: string; assetId?: string; kind: ClipKind; trackId: string; start: number; duration: number; offset: number; name: string; text?: string; textAlign?:'left'|'center'|'right'; fontWeight?:400|700; italic?:boolean; x: number; y: number; scale: number; rotation: number; opacity: number; volume: number; color?: string; fontSize?: number; textWidth?: number; bubbleColor?: string; bubbleWidth?: number; wipe?: Wipe; fit?:MediaFit; flipX?:boolean; flipY?:boolean; cropX?:number; cropY?:number; keyframes?: KeyframeMap; adjustments?: ColorAdjustments }
export interface Track { id: string; kind: TrackKind; name: string; muted: boolean; hidden: boolean; locked: boolean }
export interface Project { version: 1; name: string; fps: number; width: number; height: number; assets: Asset[]; tracks: Track[]; clips: Clip[]; background?:string; markers?:number[]; layerOrder?: string[] }
/** Límite de la secuencia, no de la duración del archivo original. */
export const MAX_TIMELINE_SECONDS = 24 * 60 * 60;
export const timelineFits = (p:Project) => p.clips.every(c => c != null && Number.isFinite(c.start) && c.start >= 0 && Number.isFinite(c.duration) && c.duration > 0 && c.start + c.duration <= MAX_TIMELINE_SECONDS);
export const uid = () => crypto.randomUUID();
export const snap = (time: number, fps = 30) => Math.max(0, Math.round(time * fps) / fps);
export const clipEnd = (c: Clip) => c.start + c.duration;
export const durationOf = (p: Project) => p.clips.reduce((end,clip) => Math.max(end,clipEnd(clip)),0);
/** Final de una pista sin construir un arreglo ni depender del límite de argumentos. */
export const trackEnd = (p: Project, trackId: string) => p.clips.reduce((end, clip) => clip.trackId === trackId ? Math.max(end, clipEnd(clip)) : end, 0);
export function makeClip(asset: Asset, trackId: string, start: number): Clip { return { id: uid(), assetId: asset.id, kind: asset.kind, trackId, start, duration: asset.kind === 'image' ? 8 : asset.duration, offset: 0, name: asset.name, x: 0, y: 0, scale: 1, rotation: 0, opacity: 1, volume: 1 }; }
export function demoProject(): Project { const asset: Asset = { id: 'demo-coast', name: 'Costa dorada.jpg', kind: 'image', duration: 8, mime: 'image/jpeg', size: 0, width: 1536, height: 1024, demo: true }; return { version: 1, name: 'Un buen comienzo', fps: 30, width: 1920, height: 1080, assets: [asset], tracks: [{ id:'text-1', kind:'text', name:'Texto 1', muted:false, hidden:false, locked:false }, { id:'video-1', kind:'video', name:'Video 1', muted:false, hidden:false, locked:false }, { id:'audio-1', kind:'audio', name:'Audio 1', muted:false, hidden:false, locked:false }], clips: [{ ...makeClip(asset, 'video-1', 0), id:'demo-clip' }, { id:'demo-title', kind:'text', trackId:'text-1', start:0, duration:8, offset:0, name:'Título de ejemplo', text:'A donde nos lleve el viento', x:0, y:0, scale:1, rotation:0, opacity:1, volume:1, color:'#ffffff', fontSize:54 }] }; }
export function splitClip(project: Project, id: string, time: number): Project { const c = project.clips.find(x => x.id === id); if (!c || !Number.isFinite(time) || project.tracks.find(t => t.id === c.trackId)?.locked) return project; const at = snap(time, project.fps); if (at <= c.start || at >= clipEnd(c)) return project; const left = { ...c, duration: at - c.start }; const right = { ...c, id: uid(), start: at, offset: c.offset + (at - c.start), duration: clipEnd(c) - at }; return { ...project, clips: project.clips.flatMap(x => x.id === id ? [left, right] : [x]) }; }
/** Duplica al final de su pista, conservando recorte, animación y ajustes. */
export function duplicateClip(project: Project, id: string): Project {
  const original = project.clips.find(c => c.id === id);
  if (!original || project.tracks.find(t => t.id === original.trackId)?.locked) return project;
  const start = trackEnd(project, original.trackId);
  const copy: Clip = { ...original, id: uid(), start };
  return { ...project, clips: [...project.clips, copy] };
}
export function updateClip(project: Project, id: string, patch: Partial<Clip>): Project { return { ...project, clips: project.clips.map(c => c.id === id ? { ...c, ...patch } : c) }; }
export function formatTime(time: number, fps = 30): string { const frames = Math.max(0, Math.floor(time * fps + 0.0001)); const f = frames % fps, s = Math.floor(frames / fps) % 60, m = Math.floor(frames / fps / 60) % 60, h = Math.floor(frames / fps / 3600); return [h,m,s,f].map(v => String(v).padStart(2,'0')).join(':'); }
export function activeAt(c: Clip, t: number) { return t >= c.start && t < clipEnd(c); }
export function projectValid(value: unknown): value is Project {
  if (!value || typeof value !== 'object') return false;
  const p=value as Project; const isFiniteNumber=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
  if(p.version!==1 || typeof p.name!=='string' || !Number.isInteger(p.fps) || p.fps<1 || p.fps>120 || !isFiniteNumber(p.width) || p.width<1 || !isFiniteNumber(p.height) || p.height<1 || !Array.isArray(p.tracks) || !Array.isArray(p.clips) || !Array.isArray(p.assets))return false;
  // every/map omiten huecos: un objeto almacenado con matrices dispersas no es un proyecto válido.
  for (const collection of [p.tracks,p.clips,p.assets]) for (const item of collection) if (item == null) return false;
  if(!timelineFits(p))return false;
  if(p.background!==undefined && (typeof p.background!=='string'||!/^#[0-9a-fA-F]{6}$/.test(p.background)))return false;
  if(p.markers!==undefined){if(!Array.isArray(p.markers)||p.markers.length>5000)return false;for(let i=0;i<p.markers.length;i++){const at=p.markers[i];if(!isFiniteNumber(at)||at<0||at>MAX_TIMELINE_SECONDS||(i>0&&p.markers[i-1]>=at))return false;}}
  if(p.layerOrder!==undefined){if(!Array.isArray(p.layerOrder))return false;const seen=new Set<string>();for(const id of p.layerOrder){if(typeof id!=='string'||seen.has(id))return false;seen.add(id);}}
  if(new Set(p.tracks.map(t=>t?.id)).size!==p.tracks.length || new Set(p.clips.map(c=>c?.id)).size!==p.clips.length || new Set(p.assets.map(a=>a?.id)).size!==p.assets.length)return false;
  if(!p.tracks.every(t=>t && typeof t.id==='string' && typeof t.name==='string' && ['video','audio','text'].includes(t.kind) && typeof t.muted==='boolean' && typeof t.hidden==='boolean' && typeof t.locked==='boolean'))return false;
  if(!p.assets.every(a=>a && typeof a.id==='string' && typeof a.name==='string' && typeof a.mime==='string' && ['image','video','audio'].includes(a.kind) && isFiniteNumber(a.duration) && a.duration>0 && isFiniteNumber(a.size) && a.size>=0 && (a.sha256===undefined || (typeof a.sha256==='string' && /^[0-9a-f]{64}$/.test(a.sha256))) && (a.unlinked===undefined || typeof a.unlinked==='boolean') && (a.demo===undefined || typeof a.demo==='boolean')))return false;
  // Los IDs ya son únicos y los elementos están validados; evita búsquedas cuadráticas por clip.
  const assetsById = new Map(p.assets.map(asset => [asset.id, asset.kind]));
  const tracksById = new Map(p.tracks.map(track => [track.id, track.kind]));
  const keysValid=(c:Clip)=>{
    if(c.keyframes===undefined)return true;
    if(!c.keyframes || Array.isArray(c.keyframes) || typeof c.keyframes!=='object' || !Object.keys(c.keyframes).every(k=>ANIMATED_PROPERTIES.includes(k as typeof ANIMATED_PROPERTIES[number])))return false;
    return ANIMATED_PROPERTIES.every(prop=>{
      const keys=c.keyframes?.[prop];if(keys===undefined)return true;if(!Array.isArray(keys))return false;
      // every omite huecos: una matriz dispersa no debe llegar al interpolador.
      for(let i=0;i<keys.length;i++){
        const key=keys[i];if(!key || !isFiniteNumber(key.at) || key.at<0 || !isFiniteNumber(key.value) || (key.easing!==undefined && !EASINGS.includes(key.easing as Easing)) || (prop==='scale'&&key.value<=0) || ((prop==='opacity'||prop==='volume')&&(key.value<0||key.value>1)) || (i>0&&keys[i-1].at>=key.at))return false;
      }
      return true;
    });
  };
  return p.clips.every(c=>c && keysValid(c) && (c.color===undefined || typeof c.color==='string') && (c.fontSize===undefined || (isFiniteNumber(c.fontSize) && c.fontSize>0)) && (c.textAlign===undefined||(c.kind==='text'&&(c.textAlign==='left'||c.textAlign==='center'||c.textAlign==='right'))) && (c.fontWeight===undefined||(c.kind==='text'&&(c.fontWeight===400||c.fontWeight===700))) && (c.italic===undefined||(c.kind==='text'&&typeof c.italic==='boolean')) && ([c.flipX,c.flipY].every(v=>v===undefined||((c.kind==='video'||c.kind==='image')&&typeof v==='boolean'))) && ([c.cropX,c.cropY].every(v=>v===undefined||((c.kind==='video'||c.kind==='image')&&isFiniteNumber(v)&&v>=0&&v<=100))) && (c.fit===undefined || ((c.kind==='video'||c.kind==='image') && (c.fit==='contain'||c.fit==='cover'))) && (c.wipe===undefined || ((c.kind==='video'||c.kind==='image') && wipeValid(c.wipe))) && (c.bubbleColor===undefined || (c.kind==='text' && typeof c.bubbleColor==='string' && /^#[0-9a-fA-F]{6}$/.test(c.bubbleColor))) && (c.textWidth===undefined || (c.kind==='text' && isFiniteNumber(c.textWidth) && c.textWidth>=10 && c.textWidth<=100)) && (c.bubbleWidth===undefined || (c.kind==='text' && isFiniteNumber(c.bubbleWidth) && c.bubbleWidth>=10 && c.bubbleWidth<=100)) && (c.adjustments===undefined || ((c.kind==='video'||c.kind==='image') && adjustmentsValid(c.adjustments))) && typeof c.id==='string' && typeof c.name==='string' && typeof c.trackId==='string' && ['image','video','audio','text'].includes(c.kind) && isFiniteNumber(c.start) && c.start>=0 && isFiniteNumber(c.duration) && c.duration>0 && isFiniteNumber(c.offset) && c.offset>=0 && [c.x,c.y,c.scale,c.rotation,c.opacity,c.volume].every(isFiniteNumber) && c.scale>0 && c.opacity>=0 && c.opacity<=1 && c.volume>=0 && c.volume<=1 && (c.kind==='text'?typeof c.text==='string':typeof c.assetId==='string' && assetsById.get(c.assetId)===c.kind) && tracksById.get(c.trackId)===(c.kind==='text'?'text':c.kind==='audio'?'audio':'video'));
}
