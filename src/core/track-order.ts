import type { Project } from './project';

export type TrackOrderMove = 'forward' | 'front' | 'backward' | 'back';
/** El orden de la lista es de delante hacia atrás, tanto en el visor como al exportar. */
export function reorderTrack(project:Project, id:string, move:TrackOrderMove):Project {
  // Evitar que un movimiento de pista borre silenciosamente un orden individual.
  if(project.layerOrder!==undefined)return project;
  const index=project.tracks.findIndex(track=>track.id===id);
  if(index<0 || project.tracks[index].locked)return project;
  const destination=move==='front'?0:move==='back'?project.tracks.length-1:move==='forward'?Math.max(0,index-1):move==='backward'?Math.min(project.tracks.length-1,index+1):index;
  if(destination===index)return project;
  const tracks=project.tracks.slice(),[track]=tracks.splice(index,1);tracks.splice(destination,0,track);
  return {...project,tracks};
}
