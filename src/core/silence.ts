import {timelineFits,type Clip,type Project} from './project';

/** Intervalos en segundos de la secuencia, inicio inclusivo y final exclusivo. */
export interface SilenceRange {start:number;end:number}
export interface SilenceWindow extends SilenceRange {rms:number}
export interface SilenceSettings {thresholdDb:number;minimumSeconds:number;paddingSeconds:number}
export const MAX_SILENCE_RANGES=200;
const EPSILON=1e-7;

/**
 * Propone solo ventanas completas bajo el umbral. El margen conserva sonido a
 * ambos lados; nunca considera un hueco sin muestras como silencio.
 */
export function suggestSilences(windows:readonly SilenceWindow[],settings:SilenceSettings):SilenceRange[] {
 const {thresholdDb,minimumSeconds,paddingSeconds}=settings;
 if(!Number.isFinite(thresholdDb)||thresholdDb < -80||thresholdDb > -10||!Number.isFinite(minimumSeconds)||minimumSeconds<.1||minimumSeconds>60||!Number.isFinite(paddingSeconds)||paddingSeconds<0||paddingSeconds>5)throw new Error('Parámetros de silencio inválidos.');
 const threshold=10**(thresholdDb/20),result:SilenceRange[]=[];let start:number|undefined,end=0,previous:number|undefined;
 const flush=()=>{if(start!==undefined&&end-start+EPSILON>=minimumSeconds){const a=start+paddingSeconds,b=end-paddingSeconds;if(b-a>EPSILON){result.push({start:a,end:b});if(result.length>MAX_SILENCE_RANGES)throw new Error('Hay demasiados silencios; analiza un clip más corto.');}}start=undefined;};
 for(const w of windows){
  if(!Number.isFinite(w.start)||!Number.isFinite(w.end)||w.start<0||w.end<=w.start||!Number.isFinite(w.rms)||w.rms<0||previous!==undefined&&Math.abs(w.start-previous)>EPSILON)throw new Error('El audio tiene muestras discontinuas o inválidas.');
  if(w.rms<=threshold){if(start===undefined)start=w.start;end=w.end;}else flush();previous=w.end;
 }
 flush();return result;
}

/** Ajusta hacia dentro a fotogramas; nunca recorta sonido fuera de la sugerencia. */
export function quantizeSilences(ranges:readonly SilenceRange[],clip:Pick<Clip,'start'|'duration'>,fps:number):SilenceRange[] {
 if(!Number.isInteger(fps)||fps<1||fps>120||!Number.isFinite(clip.start)||clip.start<0||!Number.isFinite(clip.duration)||clip.duration<=0||ranges.length>MAX_SILENCE_RANGES)throw new Error('Intervalo de silencio inválido.');
 const end=clip.start+clip.duration,result:SilenceRange[]=[];let previous=clip.start;
 for(const range of ranges){if(!Number.isFinite(range.start)||!Number.isFinite(range.end)||range.start<clip.start-EPSILON||range.end>end+EPSILON||range.start<previous-EPSILON||range.end<=range.start)throw new Error('Intervalos de silencio inválidos o solapados.');previous=range.end;
  const start=Math.ceil((range.start-EPSILON)*fps)/fps,stop=Math.floor((range.end+EPSILON)*fps)/fps;
  if(stop-start>=1/fps-EPSILON)result.push({start:Math.max(start,clip.start),end:Math.min(stop,end)});
 }
 return result;
}

/** Retira rangos solo del clip de audio, dejando huecos para no desincronizar otras pistas. */
export function removeSilences(project:Project,clipId:string,ranges:readonly SilenceRange[],newId:()=>string):Project {
 const clip=project.clips.find(c=>c.id===clipId),track=clip&&project.tracks.find(t=>t.id===clip.trackId);
 if(!clip||clip.kind!=='audio'||!track||track.locked||!ranges.length)return project;
 const cuts=quantizeSilences(ranges,clip,project.fps);if(!cuts.length)return project;
 const pieces:SilenceRange[]=[];let cursor=clip.start;const end=clip.start+clip.duration;
 for(const cut of cuts){if(cut.start-cursor>EPSILON)pieces.push({start:cursor,end:cut.start});cursor=cut.end;}if(end-cursor>EPSILON)pieces.push({start:cursor,end});
 // Rechazar un recorte completo evita borrar accidentalmente el único clip.
 if(!pieces.length)throw new Error('No se puede eliminar todo el clip de audio.');
 const used=new Set(project.clips.map(c=>c.id));const retained=pieces.map((piece,index)=>{
  const id=index===0?clip.id:newId();if(!id||(index>0&&used.has(id)))throw new Error('No se pudo asignar un identificador seguro a los clips.');used.add(id);
  return {...clip,id,start:piece.start,duration:piece.end-piece.start,offset:clip.offset+piece.start-clip.start};
 });
 const updated={...project,clips:project.clips.flatMap(c=>c.id===clip.id?retained:[c])};if(!timelineFits(updated))throw new Error('Los intervalos superan el límite de la secuencia.');return updated;
}
