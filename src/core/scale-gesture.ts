export interface Point {x:number;y:number}
/** Escala proporcional respecto al centro mediante proyección; no depende de rotación. */
export function gestureScale(initial:number,center:Point,start:Point,current:Point):number|null {
 if(![initial,center.x,center.y,start.x,start.y,current.x,current.y].every(Number.isFinite)||initial<=0)return null;
 const vx=start.x-center.x,vy=start.y-center.y,den=vx*vx+vy*vy;if(den<16)return null;
 const ratio=((current.x-center.x)*vx+(current.y-center.y)*vy)/den;
 const value=Math.max(.01,Math.min(Math.max(5,initial),initial*ratio));return Math.round(value*1000)/1000;
}
export function stepScale(initial:number,direction:-1|1,large=false):number|null {
 if(!Number.isFinite(initial)||initial<=0)return null;
 return Math.round(Math.max(.01,Math.min(Math.max(5,initial),initial+direction*(large?.25:.05)))*1000)/1000;
}
