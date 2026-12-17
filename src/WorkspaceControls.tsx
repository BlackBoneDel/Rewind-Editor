import {useRef,type KeyboardEvent,type PointerEvent} from 'react';
import {ArrowDownUp,ArrowLeftRight} from 'lucide-react';
import {boundPanelSize} from './core/workspace-layout';

type ResizeProps={label:string;value:number;min:number;max:number;orientation:'horizontal'|'vertical';direction:1|-1;edge:'left'|'right'|'top'|'bottom';onChange:(value:number)=>void};
/** Divisor con captura de puntero y alternativa de teclado; no modifica el proyecto. */
export function WorkspaceResize({label,value,min,max,orientation,direction,edge,onChange}:ResizeProps){
 const drag=useRef<{id:number;start:number;value:number}|null>(null);
 const coordinate=(event:PointerEvent<HTMLDivElement>)=>orientation==='vertical'?event.clientX:event.clientY;
 const keyDown=(event:KeyboardEvent<HTMLDivElement>)=>{
  let next:number|undefined;const step=event.shiftKey?50:10;
  if(event.key==='Home')next=min;else if(event.key==='End')next=max;
  else if(orientation==='vertical'&&(event.key==='ArrowLeft'||event.key==='ArrowRight'))next=value+(event.key==='ArrowRight'?1:-1)*direction*step;
  else if(orientation==='horizontal'&&(event.key==='ArrowUp'||event.key==='ArrowDown'))next=value+(event.key==='ArrowDown'?1:-1)*direction*step;
  if(next===undefined)return;event.preventDefault();event.stopPropagation();onChange(boundPanelSize(next,min,max));
 };
 return <div className={`workspace-resize edge-${edge}`} role="separator" tabIndex={0} aria-label={label} aria-orientation={orientation} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={`Tamaño preferido: ${value} píxeles`} title={`${label}: arrastra o usa las flechas`}
  onKeyDown={keyDown} onPointerDown={e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();drag.current={id:e.pointerId,start:coordinate(e),value};e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;onChange(boundPanelSize(d.value+(coordinate(e)-d.start)*direction,min,max));}}
  onPointerUp={e=>{if(drag.current?.id===e.pointerId)drag.current=null;}} onPointerCancel={()=>{drag.current=null;}} onLostPointerCapture={()=>{drag.current=null;}}/>;
}

/** Clic o arrastre del asa acopla el panel al lado opuesto; el botón es accesible por teclado. */
export function DockButton({label,axis,onMove}:{label:string;axis:'x'|'y';onMove:()=>void}){
 const drag=useRef<{id:number;start:number;moved:boolean}|null>(null),suppressClick=useRef(false);
 return <button type="button" className="icon-button dock-button" aria-label={label} title={`${label} (clic o arrastrar)`}
  onPointerDown={e=>{if(e.button!==0)return;suppressClick.current=false;drag.current={id:e.pointerId,start:axis==='x'?e.clientX:e.clientY,moved:false};e.currentTarget.setPointerCapture(e.pointerId);}}
  onPointerMove={e=>{const d=drag.current;if(d&&d.id===e.pointerId&&Math.abs((axis==='x'?e.clientX:e.clientY)-d.start)>30)d.moved=true;}}
  onPointerUp={e=>{const d=drag.current;if(!d||d.id!==e.pointerId)return;drag.current=null;if(d.moved){suppressClick.current=true;onMove();}}}
  onPointerCancel={()=>{drag.current=null;suppressClick.current=false;}} onKeyDown={e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();}}
  onClick={()=>{if(suppressClick.current){suppressClick.current=false;return;}onMove();}}>{axis==='x'?<ArrowLeftRight size={16}/>:<ArrowDownUp size={16}/>}</button>;
}
