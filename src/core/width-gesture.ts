import type {Point} from './scale-gesture';
/** Ancho centrado: se proyecta el movimiento sobre el eje local del texto. */
export function gestureTextWidth(initial:number,screenWidth:number,scale:number,rotation:number,start:Point,current:Point):number|null {
 if(![initial,screenWidth,scale,rotation,start.x,start.y,current.x,current.y].every(Number.isFinite)||initial<10||initial>100||screenWidth<=0||scale<=0)return null;
 const angle=rotation*Math.PI/180,delta=(current.x-start.x)*Math.cos(angle)+(current.y-start.y)*Math.sin(angle);
 return Math.round(Math.max(10,Math.min(100,initial+200*delta/(screenWidth*scale)))*100)/100;
}
export function stepTextWidth(initial:number,direction:-1|1,large=false):number|null {
 if(!Number.isFinite(initial)||initial<10||initial>100)return null;return Math.max(10,Math.min(100,initial+direction*(large?5:1)));
}
