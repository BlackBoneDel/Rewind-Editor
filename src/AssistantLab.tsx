import {useState} from 'react';
import {VoicePanel} from './VoicePanel';
import {SceneAnalysisPanel} from './SceneAnalysisPanel';
import {formatTime, type Project} from './core/project';
import {parseAssistantCommand, type AssistantProposal} from './core/assistant-actions';
import type {SceneMarkerProposal} from './core/scene-markers';

type Props={project:Project;selected:string|null;time:number;revision:number;disabled:boolean;blob?:Blob;onSeek:(time:number)=>void;onApply:(proposal:AssistantProposal)=>string;onApplyMarkers:(proposal:SceneMarkerProposal)=>string};
/** El analizador de órdenes usa reglas; la voz es una opción separada y explícita. */
export function AssistantLab({project,selected,time,revision,disabled,blob,onSeek,onApply,onApplyMarkers}:Props){
 const [command,setCommand]=useState(''),[proposal,setProposal]=useState<AssistantProposal|null>(null),[message,setMessage]=useState('');
 const clip=project.clips.find(c=>c.id===selected);
 const stale=!!proposal&&(proposal.revision!==revision||proposal.time!==time||proposal.clipId!==selected);
 const prepare=()=>{
  const action=parseAssistantCommand(command);
  if(!action){setProposal(null);setMessage('Orden no reconocida. Usa una de las tres acciones indicadas, sin combinarlas.');return;}
  if(disabled){setProposal(null);setMessage('Pausa el editor y habilita la escritura antes de preparar una acción.');return;}
  if(action!=='marker'&&!clip){setProposal(null);setMessage('Selecciona un clip primero.');return;}
  setProposal({action,clipId:selected,time,revision});setMessage('Revisa la propuesta antes de aplicarla.');
 };
 const confirm=()=>{
  if(!proposal||stale||disabled)return;
  setMessage(onApply(proposal));setProposal(null);
 };
 return <div className="library-body assistant-lab"><div className="section-title"><div><h3>Laboratorio de asistente</h3><p>Prototipo local por reglas, no es IA.</p></div></div>
  <p>Reconoce tres acciones con frases limitadas, una por vez. No aprende ni ejecuta texto libre. Nada se cambia sin tu confirmación.</p>
  <ul><li>dividir clip · «divide el clip»</li><li>cerrar hueco · «cierra el hueco»</li><li>añadir marcador · «añade un marcador»</li></ul>
  <label htmlFor="assistant-command">Orden</label><input id="assistant-command" value={command} maxLength={120} onChange={e=>{setCommand(e.target.value);setProposal(null);setMessage('');}} placeholder="dividir clip"/>
  <button type="button" className="secondary-button" disabled={disabled} onClick={prepare}>Preparar propuesta</button>
  {proposal&&<div className="assistant-proposal"><strong>Propuesta sin aplicar</strong>{!stale&&<p>{proposal.action==='split'?`Dividir ${clip?.name??'el clip'} en ${formatTime(proposal.time,project.fps)}.`:proposal.action==='close-gap'?`Cerrar el hueco anterior de ${clip?.name??'el clip'}. Solo se desplaza esta pista y puede cambiar la sincronización.`:`Añadir marcador en ${formatTime(proposal.time,project.fps)}.`}</p>}{stale?<p>La selección, el cabezal o el proyecto cambiaron. Prepara otra propuesta.</p>:<button type="button" className="secondary-button" disabled={disabled} onClick={confirm}>Confirmar propuesta</button>}<button type="button" className="secondary-button" onClick={()=>{setProposal(null);setMessage('Propuesta descartada.');}}>Descartar propuesta</button></div>}
  {message&&<p role="status">{message}</p>}
  <SceneAnalysisPanel project={project} clip={clip} blob={blob} revision={revision} disabled={disabled} onSeek={onSeek} onApplyMarkers={onApplyMarkers}/>
  <VoicePanel disabled={disabled} onUse={text=>{setCommand(text.slice(0,120));setProposal(null);setMessage('Texto copiado; revísalo antes de preparar la propuesta.');}}/>
 </div>;
}
