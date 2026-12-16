import type { Clip, Project } from './project';

/** Browser-native color adjustments. Values are deliberately limited and stored per clip. */
export interface ColorAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  grayscale: number;
  sepia: number;
  blur: number;
}
export type AdjustmentName = keyof ColorAdjustments;
export const DEFAULT_ADJUSTMENTS: Readonly<ColorAdjustments> = Object.freeze({brightness:1,contrast:1,saturation:1,grayscale:0,sepia:0,blur:0});
export const ADJUSTMENT_LIMITS: Record<AdjustmentName, readonly [number,number]> = {
  brightness:[0,2],contrast:[0,2],saturation:[0,2],grayscale:[0,1],sepia:[0,1],blur:[0,30],
};
export const ADJUSTMENT_NAMES = Object.keys(ADJUSTMENT_LIMITS) as AdjustmentName[];
export const COLOR_PRESETS: {id:string; name:string; description:string; values:ColorAdjustments}[] = [
  {id:'normal',name:'Original',description:'Sin ajustes',values:{...DEFAULT_ADJUSTMENTS}},
  {id:'cinema',name:'Cine',description:'Contraste suave',values:{...DEFAULT_ADJUSTMENTS,brightness:0.94,contrast:1.18,saturation:0.88}},
  {id:'mono',name:'Monocromo',description:'Blanco y negro',values:{...DEFAULT_ADJUSTMENTS,grayscale:1,contrast:1.1}},
  {id:'warm',name:'Cálido',description:'Tonos dorados',values:{...DEFAULT_ADJUSTMENTS,sepia:0.3,saturation:1.16,brightness:1.03}},
  {id:'soft',name:'Suave',description:'Luz atenuada',values:{...DEFAULT_ADJUSTMENTS,brightness:1.08,contrast:0.82,saturation:0.85}},
  {id:'vivid',name:'Intenso',description:'Color vibrante',values:{...DEFAULT_ADJUSTMENTS,contrast:1.08,saturation:1.4}},
];
export function adjustmentsOf(clip:Clip):ColorAdjustments {return {...DEFAULT_ADJUSTMENTS,...clip.adjustments};}
export function adjustmentsValid(value:unknown):value is ColorAdjustments {
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  const record=value as Record<string,unknown>;
  return Object.keys(record).length===ADJUSTMENT_NAMES.length && ADJUSTMENT_NAMES.every(name=>{const v=record[name], [min,max]=ADJUSTMENT_LIMITS[name];return typeof v==='number' && Number.isFinite(v) && v>=min && v<=max;});
}
export function hasAdjustments(clip:Clip):boolean {const a=adjustmentsOf(clip);return ADJUSTMENT_NAMES.some(key=>a[key]!==DEFAULT_ADJUSTMENTS[key]);}
/** Same order in CSS and Canvas; blur is expressed in project pixels. */
export function filterString(adjustments:ColorAdjustments, blurScale:number, blurUnit:'px'|'cqw'='px'):string {
  const a=adjustments;
  return `brightness(${a.brightness}) contrast(${a.contrast}) saturate(${a.saturation}) grayscale(${a.grayscale}) sepia(${a.sepia}) blur(${a.blur*blurScale}${blurUnit})`;
}
export function setAdjustments(project:Project,id:string,patch:Partial<ColorAdjustments>):Project {
  const clip=project.clips.find(c=>c.id===id);
  if(!clip || (clip.kind!=='image'&&clip.kind!=='video') || project.tracks.find(t=>t.id===clip.trackId)?.locked)return project;
  const next={...adjustmentsOf(clip),...patch};
  if(!adjustmentsValid(next))return project;
  return {...project,clips:project.clips.map(c=>c.id===id?{...c,adjustments:next}:c)};
}
