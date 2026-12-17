import type {Project} from './project';
/** El WebM usa alto elegido y ancho par para los codificadores. */
export function exportVideoSize(project:Pick<Project,'width'|'height'>,height:number):{width:number;height:number}{
 return {width:Math.max(2,Math.round((height*project.width/project.height)/2)*2),height};
}
