import {clipEnd,type Clip,type Project} from './project';

/** Elimina huecos de una pista, preservando los solapamientos dentro de cada grupo.
 * No modifica otras pistas; los tiempos entre pistas pueden perder sincronización.
 */
export function compactTrack(project:Project,trackId:string):Project {
 const track=project.tracks.find(t=>t.id===trackId);
 if(!track||track.locked)return project;
 const clips=project.clips.filter(c=>c.trackId===trackId).slice().sort((a,b)=>a.start-b.start||clipEnd(a)-clipEnd(b));
 if(!clips.length)return project;
 const positions=new Map<string,number>();let cursor=0,index=0,changed=false;
 while(index<clips.length){
  const group:Clip[]=[clips[index++]],start=group[0].start;let end=clipEnd(group[0]);
  while(index<clips.length&&clips[index].start<end){const clip=clips[index++];group.push(clip);end=Math.max(end,clipEnd(clip));}
  const shift=start-cursor;
  for(const clip of group){const next=shift>0?Math.max(0,clip.start-shift):clip.start;positions.set(clip.id,next);if(next!==clip.start)changed=true;}
  cursor=end-Math.max(0,shift);
 }
 if(!changed)return project;
 return {...project,clips:project.clips.map(c=>{const start=positions.get(c.id);return start===undefined||start===c.start?c:{...c,start};})};
}
