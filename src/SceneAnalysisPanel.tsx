import {useEffect,useRef,useState} from 'react';
import {formatTime,snap,type Clip,type Project} from './core/project';
import {MAX_SCENE_SECONDS,MAX_SCENE_SOURCE,type SceneCandidate} from './core/scene-changes';
import {addSceneMarkers,type SceneMarkerProposal} from './core/scene-markers';
import {analyzeVideoScenes} from './lib/scene-analysis';

/** Resultados orientativos de un clip fuente, no análisis de la composición ni edición automática. */
export function SceneAnalysisPanel({project,clip,blob,revision,disabled,onSeek,onApplyMarkers}:{project:Project;clip?:Clip;blob?:Blob;revision:number;disabled:boolean;onSeek:(time:number)=>void;onApplyMarkers:(proposal:SceneMarkerProposal)=>string}){
 const [result,setResult]=useState<{project:Project;blob:Blob;revision:number;clipId:string;candidates:SceneCandidate[]}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [selected,setSelected]=useState<number[]>([]),[prepared,setPrepared]=useState(false);
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 useEffect(()=>{pending.current?.abort();pending.current=null;setBusy(false);setResult(null);setSelected([]);setPrepared(false);setError('');},[project,clip?.id,blob,revision]);
 useEffect(()=>{if(disabled&&pending.current){pending.current.abort();pending.current=null;setBusy(false);setError('Análisis cancelado porque el editor está ocupado.');}},[disabled]);
 const cancel=()=>{if(!pending.current)return;pending.current.abort();pending.current=null;setBusy(false);setError('Análisis cancelado.');};
 const run=async()=>{
  if(disabled||busy||pending.current||!clip||clip.kind!=='video'||!blob)return;
  const controller=new AbortController(),base=project,clipId=clip.id,atRevision=revision;pending.current=controller;setBusy(true);setError('');setResult(null);setSelected([]);setPrepared(false);
  try{const candidates=await analyzeVideoScenes(blob,clip.offset,clip.duration,controller.signal);if(pending.current===controller)setResult({project:base,blob,revision:atRevision,clipId,candidates});}
  catch(e){if(pending.current===controller&&!controller.signal.aborted)setError(e instanceof Error?e.message:'No se pudo analizar el vídeo.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 };
 const valid=result&&result.project===project&&result.blob===blob&&result.revision===revision&&result.clipId===clip?.id?result:null;
 const eligible=!!clip&&clip.kind==='video'&&!!blob&&blob.size>0&&blob.size<=MAX_SCENE_SOURCE&&clip.duration>=1&&clip.duration<=MAX_SCENE_SECONDS;
 const batch=valid&&selected.length?addSceneMarkers(project,valid.clipId,selected):null;
 const confirm=()=>{if(!valid||!batch?.added||!prepared||disabled)return;setPrepared(false);setError(onApplyMarkers({project:valid.project,blob:valid.blob,revision:valid.revision,clipId:valid.clipId,times:selected}));};
 return <details className="scene-lab" onToggle={e=>{if(!e.currentTarget.open){cancel();setPrepared(false);}}}><summary>Buscar cambios visuales (experimental)</summary>
  <p>Compara fotogramas del clip de vídeo seleccionado cada medio segundo, sin IA. Sugiere puntos aproximados; movimientos o destellos pueden producir falsos resultados y puede omitir cortes. Analiza el original, sin efectos ni otras pistas. El análisis no modifica el proyecto.</p>
  <p>Máximo 60 segundos, 20 MiB y 8,3 megapíxeles. La compatibilidad depende del navegador. Al reproducir, exportar o cambiar el proyecto se cancela el análisis.</p>
  {!clip||clip.kind!=='video'?<p>Selecciona un clip de vídeo para analizar.</p>:!blob?<p>Vuelve a vincular el vídeo para analizarlo.</p>:!eligible?<p>Este clip está fuera de los límites admitidos.</p>:<p>Clip seleccionado: {clip.name}</p>}
  <button type="button" className="secondary-button" disabled={disabled||busy||!eligible} onClick={()=>void run()}>Analizar cambios visuales</button>{busy&&<button type="button" className="secondary-button" onClick={cancel}>Cancelar análisis visual</button>}
  {busy&&<p role="status">Analizando vídeo localmente…</p>}{error&&<p role="status">{error}</p>}
  {valid&&<div aria-live="polite"><p>{valid.candidates.length?`${valid.candidates.length} puntos para revisar:`:'No se detectaron cambios visuales con este umbral.'}</p><ul className="scene-results">{valid.candidates.map(c=><li key={c.time}><label><input type="checkbox" disabled={disabled} checked={selected.includes(c.time)} onChange={e=>{const checked=e.target.checked;setPrepared(false);setSelected(old=>checked?[...old,c.time].sort((a,b)=>a-b):old.filter(t=>t!==c.time));}}/> Seleccionar cambio en {formatTime(snap((clip?.start??0)+c.time,project.fps),project.fps)}</label> <button type="button" disabled={disabled} onClick={()=>{if(clip)onSeek(clip.start+c.time);}}>Ir a {formatTime((clip?.start??0)+c.time,project.fps)}</button> <span>· diferencia {Math.round(c.score*100)} %</span></li>)}</ul><p>Ir a un punto solo mueve el cabezal. Revisa cada punto antes de seleccionarlo: los marcadores son de secuencia y no se desplazan con los clips.</p>
   {!!selected.length&&(!batch?<p>No se pueden añadir esos marcadores: comprueba los límites del proyecto.</p>:batch.added===0?<p>Los puntos seleccionados ya tienen marcadores.</p>:<><button type="button" className="secondary-button" disabled={disabled} onClick={()=>setPrepared(true)}>Preparar {batch.added} {batch.added===1?'marcador':'marcadores'}</button>{prepared&&<div className="assistant-proposal"><p>Se añadirán {batch.added} {batch.added===1?'marcador de secuencia':'marcadores de secuencia'} en los puntos seleccionados que aún no los tengan. Se ajustan al fotograma del proyecto; no se cortarán clips. Puedes deshacer el lote.</p><button type="button" className="secondary-button" disabled={disabled} onClick={confirm}>Confirmar marcadores visuales</button><button type="button" className="secondary-button" onClick={()=>setPrepared(false)}>Descartar marcadores visuales</button></div>}</>)}
  </div>}
 </details>;
}
