export interface HudPosition {x:number;y:number}
/** Mantiene el HUD visible incluso cuando la ventana es más pequeña que el propio HUD. */
export function clampHudPosition(position:HudPosition,viewport:{width:number;height:number},size:{width:number;height:number}):HudPosition {
 const bounded=(n:number,limit:number)=>Math.min(Math.max(0,Number.isFinite(n)?n:0),Math.max(0,Number.isFinite(limit)?limit:0));
 return {x:bounded(position.x,viewport.width-size.width),y:bounded(position.y,viewport.height-size.height)};
}
export function parseHudPosition(text:string|null):HudPosition|null {
 if(!text)return null;
 try{const value:unknown=JSON.parse(text);if(!value||typeof value!=='object'||Array.isArray(value))return null;const point=value as Record<string,unknown>;return typeof point.x==='number'&&Number.isFinite(point.x)&&typeof point.y==='number'&&Number.isFinite(point.y)?{x:point.x,y:point.y}:null;}catch{return null;}
}
