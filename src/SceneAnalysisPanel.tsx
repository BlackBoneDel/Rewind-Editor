import {useEffect,useRef,useState} from 'react';
import {formatTime,type Clip,type Project} from './core/project';
import {MAX_SCENE_SECONDS,MAX_SCENE_SOURCE,type SceneCandidate} from './core/scene-changes';
import {analyzeVideoScenes} from './lib/scene-analysis';

/** Resultados orientativos de un clip fuente, no análisis de la composición ni edición automática. */
export function SceneAnalysisPanel({project,clip,blob,revision,disabled,onSeek}:{project:Project;clip?:Clip;blob?:Blob;revision:number;disabled:boolean;onSeek:(time:number)=>void}){
 const [result,setResult]=useState<{project:Project;revision:number;clipId:string;candidates:SceneCandidate[]}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 useEffect(()=>{pending.current?.abort();pending.current=null;setBusy(false);setResult(null);setError('');},[project,clip?.id,blob,revision]);
 useEffect(()=>{if(disabled&&pending.current){pending.current.abort();pending.current=null;setBusy(false);setError('Análisis cancelado porque el editor está ocupado.');}},[disabled]);
 const cancel=()=>{if(!pending.current)return;pending.current.abort();pending.current=null;setBusy(false);setError('Análisis cancelado.');};
 const run=async()=>{
  if(disabled||busy||pending.current||!clip||clip.kind!=='video'||!blob)return;
  const controller=new AbortController(),base=project,clipId=clip.id,atRevision=revision;pending.current=controller;setBusy(true);setError('');setResult(null);
  try{const candidates=await analyzeVideoScenes(blob,clip.offset,clip.duration,controller.signal);if(pending.current===controller)setResult({project:base,revision:atRevision,clipId,candidates});}
  catch(e){if(pending.current===controller&&!controller.signal.aborted)setError(e instanceof Error?e.message:'No se pudo analizar el vídeo.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 };
 const valid=result&&result.project===project&&result.revision===revision&&result.clipId===clip?.id?result:null;
 const eligible=!!clip&&clip.kind==='video'&&!!blob&&blob.size>0&&blob.size<=MAX_SCENE_SOURCE&&clip.duration>=1&&clip.duration<=MAX_SCENE_SECONDS;
 return <details className="scene-lab" onToggle={e=>{if(!e.currentTarget.open)cancel();}}><summary>Buscar cambios visuales (experimental)</summary>
  <p>Compara fotogramas del clip de vídeo seleccionado cada medio segundo, sin IA. Sugiere puntos aproximados; movimientos o destellos pueden producir falsos resultados y puede omitir cortes. Analiza el original, sin efectos ni otras pistas. No modifica el proyecto.</p>
  <p>Máximo 60 segundos, 20 MiB y 8,3 megapíxeles. La compatibilidad depende del navegador. Al reproducir, exportar o cambiar el proyecto se cancela el análisis.</p>
  {!clip||clip.kind!=='video'?<p>Selecciona un clip de vídeo para analizar.</p>:!blob?<p>Vuelve a vincular el vídeo para analizarlo.</p>:!eligible?<p>Este clip está fuera de los límites admitidos.</p>:<p>Clip seleccionado: {clip.name}</p>}
  <button type="button" className="secondary-button" disabled={disabled||busy||!eligible} onClick={()=>void run()}>Analizar cambios visuales</button>{busy&&<button type="button" className="secondary-button" onClick={cancel}>Cancelar análisis visual</button>}
  {busy&&<p role="status">Analizando vídeo localmente…</p>}{error&&<p role="status">{error}</p>}
  {valid&&<div aria-live="polite"><p>{valid.candidates.length?`${valid.candidates.length} puntos para revisar:`:'No se detectaron cambios visuales con este umbral.'}</p><ul className="scene-results">{valid.candidates.map(c=><li key={c.time}><button type="button" disabled={disabled} onClick={()=>{if(clip)onSeek(clip.start+c.time);}}>Ir a {formatTime((clip?.start??0)+c.time,project.fps)}</button> <span>· diferencia {Math.round(c.score*100)} %</span></li>)}</ul><p>Ir a un punto solo mueve el cabezal. Puedes añadir un marcador o dividir el clip manualmente.</p></div>}
 </details>;
}
