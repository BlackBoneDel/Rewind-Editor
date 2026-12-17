import {MAX_TIMELINE_SECONDS,clipEnd,type Clip,type Project,type Track} from './project';
import {visualClipsInPaintOrder} from './clip-order';

export interface SubtitleCue {start:number;end:number;text:string}
export const MAX_SUBTITLE_BYTES=2*1024*1024;
export const MAX_SUBTITLE_CUES=2000;
const error=(message:string)=>new Error(`Subtítulos SRT: ${message}`);
function timestamp(value:string):number {
 const match=/^(\d{1,2}):([0-5]\d):([0-5]\d)[,.](\d{3})$/.exec(value);if(!match)throw error('marca de tiempo inválida.');
 const n=Number(match[1])*3600+Number(match[2])*60+Number(match[3])+Number(match[4])/1000;
 if(n>MAX_TIMELINE_SECONDS)throw error('la marca de tiempo supera 24 horas.');return n;
}
/** Analiza todos los bloques antes de modificar el proyecto. No interpreta HTML ni estilos. */
export function parseSrt(input:string):SubtitleCue[] {
 const text=input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n').trim();if(!text)throw error('el archivo está vacío.');
 const blocks=text.split(/\n[ \t]*\n+/);if(blocks.length>MAX_SUBTITLE_CUES)throw error(`máximo ${MAX_SUBTITLE_CUES} entradas.`);
 return blocks.map((block,index)=>{
  const lines=block.split('\n');if(/^\d+$/.test(lines[0].trim()))lines.shift();
  const line=lines.shift()?.trim()??'',match=/^(\d{1,2}:[0-5]\d:[0-5]\d[,.]\d{3})\s*-->\s*(\d{1,2}:[0-5]\d:[0-5]\d[,.]\d{3})(?:\s+.*)?$/.exec(line);
  if(!match)throw error(`entrada ${index+1}: tiempo inválido.`);
  const start=timestamp(match[1]),end=timestamp(match[2]);if(end<=start)throw error(`entrada ${index+1}: duración no positiva.`);
  const body=lines.join('\n').replace(/<\/?[a-zA-Z][^>]*>/g,'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').trim();
  if(!body||body.length>10000)throw error(`entrada ${index+1}: texto vacío o demasiado largo.`);
  return {start,end,text:body};
 });
}
/** Añade una nueva pista de texto en una única operación, sin modificar pistas existentes. */
export function addSubtitleTrack(project:Project,cues:readonly SubtitleCue[],makeId:()=>string):{project:Project;trackId:string;firstId:string} {
 if(!cues.length||cues.length>MAX_SUBTITLE_CUES)throw error('cantidad de entradas inválida.');
 const ids=new Set([...project.tracks.map(t=>t.id),...project.clips.map(c=>c.id)]);const nextId=()=>{for(let i=0;i<12;i++){const id=makeId();if(typeof id==='string'&&id&&!ids.has(id)){ids.add(id);return id;}}throw error('no se pudo asignar un identificador único.');};
 const trackId=nextId(),track:Track={id:trackId,kind:'text',name:`Subtítulos ${project.tracks.filter(t=>t.kind==='text').length+1}`,muted:false,hidden:false,locked:false};
 const clips:Clip[]=cues.map((cue,i)=>{if(!Number.isFinite(cue.start)||!Number.isFinite(cue.end)||cue.start<0||cue.end>MAX_TIMELINE_SECONDS||cue.end<=cue.start||typeof cue.text!=='string'||!cue.text.trim()||cue.text.length>10000)throw error(`entrada ${i+1} inválida.`);return {id:nextId(),kind:'text',trackId,start:cue.start,duration:cue.end-cue.start,offset:0,name:`Subtítulo ${i+1}`,text:cue.text,x:0,y:project.height*.35,scale:1,rotation:0,opacity:1,volume:1,color:'#ffffff',fontSize:Math.max(16,Math.min(4000,Math.round(project.height*.05)))};});
 const layerOrder=project.layerOrder===undefined?undefined:[...visualClipsInPaintOrder(project).map(c=>c.id),...clips.map(c=>c.id)];
 return {project:{...project,tracks:[track,...project.tracks],clips:[...project.clips,...clips],...(layerOrder?{layerOrder}:{})},trackId,firstId:clips[0].id};
}
function srtTime(ms:number):string {const h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60,n=ms%1000;return `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')},${String(n).padStart(3,'0')}`;}
/** Exporta una pista de texto. SRT solo conserva tiempos y contenido, no estilo ni animación. */
export function subtitlesFromTrack(project:Project,trackId:string):string {
 const track=project.tracks.find(t=>t.id===trackId);if(!track||track.kind!=='text')throw error('selecciona una pista de texto.');
 const clips=project.clips.filter(c=>c.kind==='text'&&c.trackId===trackId&&c.text?.trim()).slice().sort((a,b)=>a.start-b.start||clipEnd(a)-clipEnd(b));if(!clips.length)throw error('la pista no tiene textos.');if(clips.length>MAX_SUBTITLE_CUES)throw error(`máximo ${MAX_SUBTITLE_CUES} entradas.`);
 return clips.map((c,i)=>{let start=Math.round(c.start*1000),end=Math.round(clipEnd(c)*1000);if(end<=start){end=Math.min(MAX_TIMELINE_SECONDS*1000,start+1);start=Math.max(0,end-1);}const text=(c.text??'').replace(/\r\n?/g,'\n').replace(/\n[ \t]*\n+/g,'\n').trim();return `${i+1}\n${srtTime(start)} --> ${srtTime(end)}\n${text}`;}).join('\n\n')+'\n';
}
