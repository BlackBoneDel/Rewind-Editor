import {clipEnd,MAX_TIMELINE_SECONDS,snap,type Project} from './project';
import {MAX_SCENE_RESULTS,SCENE_INTERVAL} from './scene-changes';

export type SceneMarkerProposal={project:Project;blob:Blob;revision:number;clipId:string;times:number[]};

/** Calcula un lote atómico de marcadores de secuencia. No modifica clips ni desplaza pistas. */
export function addSceneMarkers(project:Project,clipId:string,times:number[]):{project:Project;added:number}|null{
 const clip=project.clips.find(item=>item.id===clipId);
 if(!clip||clip.kind!=='video'||!Array.isArray(times)||!times.length||times.length>MAX_SCENE_RESULTS)return null;
 const original=project.markers??[],markers=new Set(original);let previous=0;
 for(const time of times){
  if(!Number.isFinite(time)||time<=previous||time>=clip.duration||!Number.isInteger(time/SCENE_INTERVAL))return null;
  const at=snap(clip.start+time,project.fps);
  if(!Number.isFinite(at)||at<=clip.start||at>=clipEnd(clip)||at>MAX_TIMELINE_SECONDS)return null;
  markers.add(at);previous=time;
 }
 if(markers.size>5000)return null;
 const added=markers.size-original.length;
 return {project:added?{...project,markers:[...markers].sort((a,b)=>a-b)}:project,added};
}
