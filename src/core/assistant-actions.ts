import {clipEnd, durationOf, snap, splitClip, type Project} from './project';
import {closeGapBefore} from './timeline';
import {addMarker} from './markers';

/** Prototipo por órdenes exactas, no interpreta lenguaje natural ni ejecuta salida de un modelo. */
export type AssistantAction='split'|'close-gap'|'marker';
export type AssistantProposal={action:AssistantAction; clipId:string|null; time:number; revision:number};
export function parseAssistantCommand(input:string):AssistantAction|null {
  const command=input.trim().toLocaleLowerCase('es').replace(/\s+/g,' ');
  if(command==='dividir clip')return 'split';
  if(command==='cerrar hueco')return 'close-gap';
  if(command==='añadir marcador')return 'marker';
  return null;
}
/** Se recalcula al confirmar. Nunca aplica acciones arbitrarias ni confía en nombres del medio. */
export function applyAssistantAction(project:Project,proposal:AssistantProposal):Project|null {
  if(!Number.isFinite(proposal.time)||proposal.time<0||proposal.time>durationOf(project))return null;
  if(proposal.action==='marker'){
    const next=addMarker(project,proposal.time);return next===project?null:next;
  }
  if(proposal.action!=='split'&&proposal.action!=='close-gap')return null;
  const clip=project.clips.find(c=>c.id===proposal.clipId),track=project.tracks.find(t=>t.id===clip?.trackId);
  if(!clip||!track||track.locked)return null;
  if(proposal.action==='split'){
    const at=snap(proposal.time,project.fps);
    if(at<=clip.start||at>=clipEnd(clip))return null;
    return splitClip(project,clip.id,at);
  }
  const next=closeGapBefore(project,clip.id);return !next||next===project?null:next;
}
