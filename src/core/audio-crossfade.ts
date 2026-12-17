import type {Keyframe} from './animation';
import type {Clip,Project} from './project';

export type AudioCrossfadeMode = 'linear' | 'equal-power';
export interface AudioCrossfadeDefinition {outgoingId:string;duration:number;incomingKeys:Keyframe[];outgoingKeys:Keyframe[]}
/** Cruce de dos clips de audio sin cambiar tiempos, niveles base ni otras claves. */
export function audioCrossfadeDefinition(project:Project,incomingId:string,seconds:number,mode:AudioCrossfadeMode='linear'):AudioCrossfadeDefinition|null {
 const incoming=project.clips.find(c=>c.id===incomingId);
 if(!incoming||incoming.kind!=='audio'||!Number.isFinite(seconds)||seconds<=0||(mode!=='linear'&&mode!=='equal-power'))return null;
 const tracks=new Map(project.tracks.map(t=>[t.id,t]));const track=tracks.get(incoming.trackId);
 if(!track||track.kind!=='audio'||track.locked||track.muted||incoming.keyframes?.volume?.length)return null;
 const inEnd=incoming.start+incoming.duration;
 if(!Number.isFinite(incoming.start)||incoming.start<0||!Number.isFinite(inEnd)||inEnd<=incoming.start||!Number.isFinite(incoming.offset)||incoming.offset<0||!Number.isFinite(incoming.volume)||incoming.volume<0||incoming.volume>1)return null;
 // No elegir arbitrariamente si más de un clip audible cruza el comienzo.
 const candidates:Clip[]=project.clips.filter(c=>{
  if(c.id===incoming.id||c.kind!=='audio'||!Number.isFinite(c.start)||!Number.isFinite(c.duration))return false;
  const t=tracks.get(c.trackId);
  return !!t&&t.kind==='audio'&&!t.muted&&c.start<incoming.start&&c.start+c.duration>incoming.start;
 });
 if(candidates.length!==1)return null;
 const outgoing=candidates[0],outTrack=tracks.get(outgoing.trackId),outEnd=outgoing.start+outgoing.duration;
 if(!outTrack||outTrack.locked||outgoing.keyframes?.volume?.length||!Number.isFinite(outEnd)||outEnd>inEnd||!Number.isFinite(outgoing.offset)||outgoing.offset<0||!Number.isFinite(outgoing.volume)||outgoing.volume<0||outgoing.volume>1)return null;
 const duration=Math.min(seconds,outEnd-incoming.start),inFirst=incoming.offset,outFirst=outgoing.offset+incoming.start-outgoing.start,inLast=inFirst+duration,outLast=outFirst+duration;
 if(!Number.isFinite(duration)||duration<=0||incoming.start+duration<=incoming.start||!Number.isFinite(outFirst)||outFirst<0||!Number.isFinite(inLast)||!Number.isFinite(outLast)||inLast<=inFirst||outLast<=outFirst)return null;
 return {outgoingId:outgoing.id,duration,incomingKeys:[{at:inFirst,value:0,...(mode==='equal-power'?{easing:'sine-out' as const}:{})},{at:inLast,value:incoming.volume}],outgoingKeys:[{at:outFirst,value:outgoing.volume,...(mode==='equal-power'?{easing:'sine-in' as const}:{})},{at:outLast,value:0}]};
}
/** Se aplica en una sola operación para mantener el historial atómico. */
export function addAudioCrossfade(project:Project,incomingId:string,seconds:number,mode:AudioCrossfadeMode='linear'):Project {
 const definition=audioCrossfadeDefinition(project,incomingId,seconds,mode);if(!definition)return project;
 return {...project,clips:project.clips.map(c=>{const volume=c.id===incomingId?definition.incomingKeys:c.id===definition.outgoingId?definition.outgoingKeys:null;return volume?{...c,keyframes:{...c.keyframes,volume}}:c;})};
}
