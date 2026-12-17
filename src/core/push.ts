import type {Clip,Project} from './project';
import type {Keyframe} from './animation';
import {COVER_DIRECTIONS,type CoverDirection} from './cover';
import {dissolveCandidate} from './transitions';

export interface PushDefinition {lowerId:string;property:'x'|'y';duration:number;upperKeys:Keyframe[];lowerKeys:Keyframe[]}
/** Dos clips sin transformaciones se mueven en sincronía; nunca sustituye claves previas. */
export function pushDefinition(project:Project,id:string,direction:CoverDirection,seconds:number):PushDefinition|null {
 const candidate=dissolveCandidate(project,id),upper=project.clips.find(c=>c.id===id),lower=project.clips.find(c=>c.id===candidate?.lowerId);
 if(!candidate||!upper||!lower||!COVER_DIRECTIONS.some(item=>item.id===direction)||!Number.isFinite(seconds)||seconds<=0)return null;
 const lowerTrack=project.tracks.find(track=>track.id===lower.trackId);if(!lowerTrack||lowerTrack.locked)return null;
 const supported=(clip:Clip)=>clip.x===0&&clip.y===0&&clip.scale===1&&clip.rotation===0&&(['x','y','scale','rotation'] as const).every(prop=>!clip.keyframes?.[prop]?.length);
 if(!supported(upper)||!supported(lower))return null;
 const property=direction==='left'||direction==='right'?'x':'y',size=property==='x'?project.width:project.height,sign=direction==='left'||direction==='up'?-1:1;
 const duration=Math.min(seconds,candidate.duration),atUpper=upper.offset,atLower=lower.offset+(upper.start-lower.start),endUpper=atUpper+duration,endLower=atLower+duration;
 if(!Number.isFinite(size)||size<=0||!Number.isFinite(atUpper)||atUpper<0||!Number.isFinite(atLower)||atLower<0||!Number.isFinite(endUpper)||!Number.isFinite(endLower)||endUpper<=atUpper||endLower<=atLower)return null;
 return {lowerId:lower.id,property,duration,upperKeys:[{at:atUpper,value:sign*size},{at:endUpper,value:0}],lowerKeys:[{at:atLower,value:0},{at:endLower,value:-sign*size}]};
}
export function addPush(project:Project,id:string,direction:CoverDirection,seconds:number):Project {
 const definition=pushDefinition(project,id,direction,seconds);if(!definition)return project;
 return {...project,clips:project.clips.map(clip=>{const keys=clip.id===id?definition.upperKeys:clip.id===definition.lowerId?definition.lowerKeys:null;return keys?{...clip,keyframes:{...clip.keyframes,[definition.property]:keys}}:clip;})};
}
