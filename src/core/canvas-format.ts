import type {Project} from './project';

/** Cambiar el lienzo no transforma clips ni fotogramas clave. */
export const CANVAS_FORMATS=[
 {id:'horizontal',label:'Horizontal 16:9',width:1920,height:1080},
 {id:'vertical',label:'Vertical 9:16',width:1080,height:1920},
 {id:'square',label:'Cuadrado 1:1',width:1080,height:1080},
 {id:'cinema',label:'Cine 2.40:1',width:1920,height:800},
] as const;
export function canvasFormatOf(project:Pick<Project,'width'|'height'>):string {
 return CANVAS_FORMATS.find(f=>f.width===project.width&&f.height===project.height)?.id??'custom';
}
export function setCanvasFormat(project:Project,id:string):Project {
 const format=CANVAS_FORMATS.find(f=>f.id===id);
 if(!format||(project.width===format.width&&project.height===format.height))return project;
 return {...project,width:format.width,height:format.height};
}
