import {clipEnd, durationOf, snap, splitClip, type Project} from './project';
import {closeGapBefore} from './timeline';
import {addMarker} from './markers';

/** Intenciones fijas: nunca interpreta una frase arbitraria ni ejecuta salida de un modelo. */
export type AssistantAction='split'|'close-gap'|'marker';
export type AssistantProposal={action:AssistantAction; clipId:string|null; time:number; revision:number};
const commands:Record<string,AssistantAction>=Object.assign(Object.create(null),{
 'dividir clip':'split','dividir el clip':'split','divide clip':'split','divide el clip':'split','cortar clip':'split','cortar el clip':'split','corta el clip':'split','divide este clip':'split','divide el clip seleccionado':'split',
 'cerrar hueco':'close-gap','cerrar el hueco':'close-gap','cierra el hueco':'close-gap','cierra el hueco anterior':'close-gap','cerrar hueco anterior':'close-gap',
 'anadir marcador':'marker','anadir un marcador':'marker','anade marcador':'marker','anade un marcador':'marker','agregar marcador':'marker','agrega un marcador':'marker','pon un marcador':'marker','crear marcador':'marker',
});
export function parseAssistantCommand(input:string):AssistantAction|null {
  if(typeof input!=='string'||input.length>120)return null;
  // Solo signos finales de frase y cortesía en los extremos. Se rechazan frases
  // compuestas, negaciones, instrucciones ocultas y cualquier palabra extra.
  const text=input.trim().toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').replace(/^¡/,'').replace(/[.!]$/,'').trim();
  const command=text.replace(/^por favor,? /,'').replace(/,? por favor$/,'');
  return commands[command]??null;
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
