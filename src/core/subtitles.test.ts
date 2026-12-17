import {describe,it,expect} from 'vitest';
import {addSubtitleTrack,MAX_SUBTITLE_CUES,parseSrt,subtitlesFromTrack} from './subtitles';
import {demoProject,projectValid} from './project';
import {visualClipsInPaintOrder} from './clip-order';
const source='\uFEFF1\r\n00:00:01,234 --> 00:00:02,567\r\n<i>Hola</i>\r\nmundo\r\n\r\n2\r\n00:00:02.000 --> 00:00:03.050\r\nOtro';
describe('SRT',()=>{
 it('lee UTF-8, líneas múltiples, etiquetas, CRLF y solapamientos',()=>{expect(parseSrt(source)).toEqual([{start:1.234,end:2.567,text:'Hola\nmundo'},{start:2,end:3.05,text:'Otro'}]);});
 it.each(['','1\n00:00:02,000 --> 00:00:01,000\nNo','1\n00:01:61,000 --> 00:02:02,000\nNo','1\n24:00:00,000 --> 24:00:00,001\nNo','1\n00:00:00,000 --> 00:00:01,000\n<i></i>','hola'])('rechaza una entrada inválida sin producir cues: %s',text=>{expect(()=>parseSrt(text)).toThrow();});
 it('limita el número de entradas',()=>{expect(()=>parseSrt(Array(MAX_SUBTITLE_CUES+1).fill('00:00:00,000 --> 00:00:01,000\na').join('\n\n'))).toThrow('máximo');});
 it('agrega una pista nueva en primer plano preservando el orden personalizado',()=>{const p=demoProject();p.layerOrder=['demo-title','demo-clip'];const original=JSON.stringify(p);let n=0;const result=addSubtitleTrack(p,parseSrt(source),()=>`nuevo-${n++}`);expect(JSON.stringify(p)).toBe(original);expect(projectValid(result.project)).toBe(true);expect(result.project.tracks[0].id).toBe(result.trackId);expect(visualClipsInPaintOrder(result.project).map(c=>c.id)).toEqual(['demo-title','demo-clip','nuevo-1','nuevo-2']);expect(result.project.clips.at(-2)).toMatchObject({id:result.firstId,start:1.234,duration:expect.closeTo(1.333),text:'Hola\nmundo'});});
 it('rechaza tiempos e identificadores inválidos sin mutar',()=>{const p=demoProject(),before=JSON.stringify(p);expect(()=>addSubtitleTrack(p,[{start:1,end:0,text:'hola'}],()=>crypto.randomUUID())).toThrow();expect(()=>addSubtitleTrack(p,parseSrt(source),()=> 'demo-clip')).toThrow('identificador');expect(JSON.stringify(p)).toBe(before);});
 it('exporta la pista seleccionada, ordena y redondea a milisegundos',()=>{let n=0;const {project,trackId}=addSubtitleTrack(demoProject(),parseSrt(source).reverse(),()=>`id-${n++}`);const result=subtitlesFromTrack(project,trackId);expect(parseSrt(result)).toEqual(parseSrt(source));expect(()=>subtitlesFromTrack(project,'video-1')).toThrow();expect(()=>subtitlesFromTrack(project,'audio-1')).toThrow();});
 it('conserva una duración mínima de un milisegundo',()=>{let n=0;const p=addSubtitleTrack(demoProject(),[{start:86399.9998,end:86400,text:'fin'}],()=>`id-${n++}`);expect(parseSrt(subtitlesFromTrack(p.project,p.trackId))[0]).toEqual({start:86399.999,end:86400,text:'fin'});});
});
