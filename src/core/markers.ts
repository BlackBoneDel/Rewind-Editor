import {MAX_TIMELINE_SECONDS,snap,type Project} from './project';

/** Marcadores de tiempo de la secuencia: no se desplazan con los clips ni modifican la exportación. */
export function addMarker(project:Project,time:number):Project {
 if(!Number.isFinite(time)||time<0||time>MAX_TIMELINE_SECONDS)return project;
 const at=snap(time,project.fps),markers=project.markers??[];
 if(at>MAX_TIMELINE_SECONDS||markers.length>=5000||markers.includes(at))return project;
 return {...project,markers:[...markers,at].sort((a,b)=>a-b)};
}
export function removeMarker(project:Project,at:number):Project {
 if(!Number.isFinite(at)||!project.markers?.includes(at))return project;
 const markers=project.markers.filter(value=>value!==at);
 return {...project,markers};
}
export function adjacentMarker(project:Project,time:number,direction:-1|1,limit:number):number|null {
 if(!Number.isFinite(time)||!Number.isFinite(limit)||limit<0)return null;
 const markers=project.markers??[];
 if(direction===1)return markers.find(at=>at>time+1e-7&&at<=limit)??null;
 for(let i=markers.length-1;i>=0;i--)if(markers[i]<time-1e-7&&markers[i]<=limit)return markers[i];
 return null;
}
