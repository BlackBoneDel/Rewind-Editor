import {durationOf,type Project} from './project';
export interface ExportRange {start:number;end:number}
/** Intervalo semiabierto de la secuencia; una ausencia representa la secuencia completa. */
export function resolveExportRange(project:Project,range?:ExportRange):ExportRange {
 const duration=durationOf(project),start=range?.start??0,end=range?.end??duration;
 if(!Number.isFinite(start)||!Number.isFinite(end)||start<0||end>duration||end<=start)throw new Error('El intervalo de exportación debe estar dentro de la secuencia y tener duración positiva.');
 return {start,end};
}

/** Segmento encerrado por los marcadores inmediatos, sin desplazar ni modificar el cabezal. */
export function markerExportRange(project:Project,time:number):ExportRange|null {
 const duration=durationOf(project);if(!Number.isFinite(time)||time<0||time>duration)return null;
 const markers=project.markers??[];let start:number|undefined,end:number|undefined;
 for(const at of markers){if(at<=time+1e-7)start=at;else {end=at;break;}}
 if(start===undefined||end===undefined||end>duration||end<=start)return null;
 return {start,end};
}
