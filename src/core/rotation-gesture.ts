import type {Point} from './scale-gesture';

/** Ángulo de pantalla alrededor del centro. No se calcula cerca del centro. */
export function pointerAngle(center:Point,pointer:Point):number|null {
 if(![center.x,center.y,pointer.x,pointer.y].every(Number.isFinite))return null;
 const x=pointer.x-center.x,y=pointer.y-center.y;if(Math.hypot(x,y)<8)return null;
 return Math.atan2(y,x)*180/Math.PI;
}
/** Incremento firmado que cruza ±180° sin saltos. */
export function rotationDelta(previous:number,next:number):number|null {
 if(!Number.isFinite(previous)||!Number.isFinite(next))return null;
 return ((next-previous+540)%360+360)%360-180;
}
/** Redondeo de precisión opcional, sin normalizar vueltas que puedan estar animadas. */
export function rotationValue(initial:number,delta:number,snap=false):number|null {
 if(!Number.isFinite(initial)||!Number.isFinite(delta)||!Number.isFinite(initial+delta))return null;
 const value=initial+delta,result=snap?Math.round(value/15)*15:Math.round(value*10)/10;
 return Number.isFinite(result)?result:null;
}
export function stepRotation(initial:number,direction:-1|1,large=false):number|null {
 return rotationValue(initial,direction*(large?15:1));
}
