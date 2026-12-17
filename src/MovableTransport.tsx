import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react';
import {ArrowDownUp,Grip, RotateCcw} from 'lucide-react';
import {clampHudPosition,parseHudPosition,type HudPosition} from './core/hud-position';

const STORAGE_KEY='rewind-viewer-hud-position';
function readPosition():HudPosition|null {try{return parseHudPosition(localStorage.getItem(STORAGE_KEY));}catch{return null;}}

/** Preferencia de interfaz local: no modifica el proyecto ni el historial. */
export function MovableTransport({children}:{children:ReactNode}){
 const [position,setPosition]=useState<HudPosition|null>(readPosition);
 const [vertical,setVertical]=useState(()=>{try{return !!readPosition()&&localStorage.getItem('rewind-viewer-hud-vertical')==='1';}catch{return false;}});
 const container=useRef<HTMLDivElement>(null);
 const drag=useRef<{pointer:number;startX:number;startY:number;origin:HudPosition}|null>(null);
 const clamp=useCallback((value:HudPosition)=>{const r=container.current?.getBoundingClientRect();return clampHudPosition(value,{width:window.innerWidth,height:window.innerHeight},{width:r?.width??0,height:r?.height??0});},[]);
 useEffect(()=>{try{if(position)localStorage.setItem(STORAGE_KEY,JSON.stringify(position));else localStorage.removeItem(STORAGE_KEY);}catch{/* La preferencia es opcional. */}},[position]);
 useEffect(()=>{try{if(vertical)localStorage.setItem('rewind-viewer-hud-vertical','1');else localStorage.removeItem('rewind-viewer-hud-vertical');}catch{/* Preferencia opcional. */}},[vertical]);
 const keepVisible=useCallback(()=>setPosition(current=>{if(!current)return current;const next=clamp(current);return next.x===current.x&&next.y===current.y?current:next;}),[clamp]);
 useLayoutEffect(()=>{keepVisible();},[position,vertical,keepVisible]);
 useEffect(()=>{window.addEventListener('resize',keepVisible);return()=>window.removeEventListener('resize',keepVisible);},[keepVisible]);
 const origin=()=>{const r=container.current?.getBoundingClientRect();return position??{x:r?.left??0,y:r?.top??0};};
 const move=(next:HudPosition)=>setPosition(clamp(next));
 return <div ref={container} className={`transport${position?' transport-floating':''}${vertical?' transport-vertical':''}`} style={position?{left:position.x,top:position.y}:undefined}>
  <button type="button" className="hud-grip" aria-label="Mover controles del visor" title="Arrastra o usa las flechas para mover los controles"
   onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();const initial=origin();drag.current={pointer:e.pointerId,startX:e.clientX,startY:e.clientY,origin:initial};e.currentTarget.setPointerCapture(e.pointerId);}}
   onPointerMove={e=>{const d=drag.current;if(!d||d.pointer!==e.pointerId)return;move({x:d.origin.x+e.clientX-d.startX,y:d.origin.y+e.clientY-d.startY});}}
   onPointerUp={e=>{if(drag.current?.pointer===e.pointerId)drag.current=null;}}
   onPointerCancel={()=>{drag.current=null;}}
   onKeyDown={e=>{const delta:{[key:string]:HudPosition}={ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0},ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1}};const d=delta[e.key];if(!d)return;e.preventDefault();e.stopPropagation();const p=origin(),step=e.shiftKey?50:10;move({x:p.x+d.x*step,y:p.y+d.y*step});}}><Grip size={15}/></button>
  {children}
  <button type="button" className="hud-orientation" aria-label={vertical?'Poner controles en horizontal':'Poner controles en vertical'} title={vertical?'Controles horizontales':'Controles verticales'} onClick={()=>{if(!position)setPosition(origin());setVertical(value=>!value);}}><ArrowDownUp size={15}/></button>
  {position&&<button type="button" className="hud-reset" aria-label="Restablecer controles del visor" title="Restablecer posición" onClick={()=>{drag.current=null;setPosition(null);setVertical(false);}}><RotateCcw size={14}/></button>}
 </div>;
}
