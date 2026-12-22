import {useEffect,useRef,useState} from 'react';
import {quantizeSilences,type SilenceRange,type SilenceSettings} from './core/silence';
import type {Clip,Project} from './core/project';

export function SilencePanel({clip,project,blob,disabled,getRevision,onApply,onListen}:{clip:Clip;project:Project;blob?:Blob;disabled:boolean;getRevision:()=>number;onApply:(base:Project,revision:number,ranges:SilenceRange[])=>void;onListen:(time:number)=>void}){
 const [settings,setSettings]=useState<SilenceSettings>({thresholdDb:-35,minimumSeconds:.5,paddingSeconds:.1});
 const [result,setResult]=useState<{base:Project;revision:number;ranges:SilenceRange[];selected:boolean[]}|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const abort=useRef<AbortController|null>(null);
 useEffect(()=>()=>{abort.current?.abort();},[]);
 useEffect(()=>{abort.current?.abort();setResult(null);setError('');},[project,clip.id,blob]);
 const change=(key:keyof SilenceSettings,value:number)=>{abort.current?.abort();setResult(null);setError('');setSettings(s=>({...s,[key]:value}));};
 const run=async()=>{if(!blob||busy)return;const controller=new AbortController(),revision=getRevision();abort.current=controller;setBusy(true);setError('');setResult(null);try{const {analyzeSilence}=await import('./lib/analyze-silence');const suggestions=await analyzeSilence(blob,clip,settings,controller.signal);if(!controller.signal.aborted){if(getRevision()!==revision)throw new Error('El proyecto cambió; analiza el audio de nuevo.');const ranges=quantizeSilences(suggestions,clip,project.fps);setResult({base:project,revision,ranges,selected:ranges.map(()=>true)});}}catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'No se pudo analizar el audio.');}finally{if(abort.current===controller){abort.current=null;setBusy(false);}}};
 const validResult=result?.base===project&&result.revision===getRevision()?result:null;
 return <section className="inspector-section silence-panel" aria-label="Eliminar silencios"><div className="inspector-section-title"><strong>Eliminar silencios</strong></div><p>Revisa los cortes antes de aplicarlos. Se dejan huecos: las otras pistas no se desplazan.</p>
 <label>Umbral (dB) <input aria-label="Umbral de silencio en dB" type="number" min="-80" max="-10" step="1" value={settings.thresholdDb} onChange={e=>change('thresholdDb',e.target.valueAsNumber)}/></label>
 <label>Duración mínima (s) <input aria-label="Duración mínima de silencio" type="number" min="0.1" max="60" step="0.1" value={settings.minimumSeconds} onChange={e=>change('minimumSeconds',e.target.valueAsNumber)}/></label>
 <label>Margen conservado (s) <input aria-label="Margen de silencio conservado" type="number" min="0" max="5" step="0.05" value={settings.paddingSeconds} onChange={e=>change('paddingSeconds',e.target.valueAsNumber)}/></label>
 <p>Solo audio mono o estéreo, hasta 10 minutos y 256 MiB. Escucha el resultado y usa Deshacer si es necesario.</p>
 <button disabled={disabled||!blob||busy} onClick={()=>void run()}>Analizar silencios</button>{busy&&<button onClick={()=>abort.current?.abort()}>Cancelar análisis</button>}{!blob&&<p>Vuelve a vincular el archivo para analizarlo.</p>}{error&&<p role="alert">{error}</p>}
 {validResult&&<div aria-live="polite"><p>{validResult.ranges.length?`${validResult.ranges.length} cortes propuestos (segundos en la línea de tiempo):`:'No se encontraron cortes aplicables.'}</p><ul className="silence-ranges">{validResult.ranges.map((r,i)=><li key={`${r.start}-${r.end}`}><label><input type="checkbox" checked={validResult.selected[i]} onChange={e=>setResult({...validResult,selected:validResult.selected.map((v,j)=>i===j?e.target.checked:v)})}/> {r.start.toFixed(2)}–{r.end.toFixed(2)} s</label> <button onClick={()=>onListen(Math.max(clip.start,r.start-0.5))} aria-label={`Escuchar desde antes del corte ${i+1}`}>Escuchar</button></li>)}</ul>{validResult.ranges.length>0&&<button disabled={disabled||!validResult.selected.some(Boolean)} onClick={()=>onApply(validResult.base,validResult.revision,validResult.ranges.filter((_,i)=>validResult.selected[i]))}>Aplicar cortes seleccionados</button>}</div>}
 </section>;
}
