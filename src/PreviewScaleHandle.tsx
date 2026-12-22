import {useEffect,useLayoutEffect,useRef,useState,type RefObject} from 'react';
import {animatedValue} from './core/animation';
import {gestureScale,stepScale} from './core/scale-gesture';
import {activeAt,type Project} from './core/project';

type Position={x:number;y:number};
type Drag={id:string;base:Project;editRevision:number;at:number;scale:number;center:Position;start:Position;value:number;moved:boolean};
export function PreviewScaleHandle({screen,project,selected,time,canEdit,revision,onPreview,onStart,onCommit}:{screen:RefObject<HTMLDivElement|null>;project:Project;selected:string|null;time:number;canEdit:boolean;revision:unknown;onPreview:(value:{id:string;scale:number}|null)=>void;onStart:()=>number;onCommit:(id:string,scale:number,base:Project,at:number,editRevision:number)=>void}){
 const [position,setPosition]=useState<Position|null>(null),drag=useRef<Drag|null>(null);const clip=project.clips.find(c=>c.id===selected),track=clip&&project.tracks.find(t=>t.id===clip.trackId),eligible=!!clip&&['image','video','text'].includes(clip.kind)&&activeAt(clip,time)&&!track?.hidden,disabled=!canEdit||!track||track.locked;
 const target=()=>{const parent=screen.current;if(!parent||!selected)return null;return Array.from(parent.querySelectorAll<HTMLElement>('[data-preview-clip]')).find(node=>node.dataset.previewClip===selected)??null;};
 useLayoutEffect(()=>{const parent=screen.current,node=target();if(!eligible||!parent||!node){setPosition(null);return;}const box=parent.getBoundingClientRect(),bounds=node.getBoundingClientRect();if(!box.width||!box.height||bounds.right<=box.left||bounds.left>=box.right||bounds.bottom<=box.top||bounds.top>=box.bottom){setPosition(null);return;}const next={x:Math.max(15,Math.min(box.width-15,bounds.right-box.left-(clip?.kind==='text'?40:8))),y:Math.max(15,Math.min(box.height-15,bounds.bottom-box.top-8))};setPosition(old=>old&&Math.abs(old.x-next.x)<.1&&Math.abs(old.y-next.y)<.1?old:next);},[project,selected,time,revision,eligible,screen]);
 useEffect(()=>{const current=drag.current;if(current&&(current.base!==project||current.id!==selected||current.at!==time||disabled)){drag.current=null;onPreview(null);}},[project,selected,time,disabled,onPreview]);
 if(!clip||!position||!eligible)return null;
 const label=`Ajustar escala de ${clip.kind==='image'?'imagen':clip.kind==='video'?'video':'texto'}`;
 return <button type="button" className="preview-scale-handle" style={{left:position.x,top:position.y}} aria-label={label} title="Arrastra para cambiar la escala desde el centro; también puedes usar las flechas" disabled={disabled}
  onPointerDown={e=>{if(disabled||e.button!==0)return;const node=target();if(!node)return;const rect=node.getBoundingClientRect(),scale=animatedValue(clip,'scale',time),center={x:rect.left+rect.width/2,y:rect.top+rect.height/2},start={x:e.clientX,y:e.clientY};if(gestureScale(scale,center,start,start)===null)return;e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:clip.id,base:project,editRevision:onStart(),at:time,scale,center,start,value:scale,moved:false};}}
  onPointerMove={e=>{const d=drag.current;if(!d||!e.currentTarget.hasPointerCapture(e.pointerId))return;const value=gestureScale(d.scale,d.center,d.start,{x:e.clientX,y:e.clientY});if(value===null)return;if(Math.hypot(e.clientX-d.start.x,e.clientY-d.start.y)>3)d.moved=true;if(d.moved){d.value=value;onPreview({id:d.id,scale:value});}}}
  onPointerUp={e=>{const d=drag.current;if(!d)return;e.stopPropagation();drag.current=null;onPreview(null);if(d.moved&&Math.abs(d.value-d.scale)>1e-6)onCommit(d.id,d.value,d.base,d.at,d.editRevision);}}
  onPointerCancel={()=>{drag.current=null;onPreview(null);}} onLostPointerCapture={()=>{if(drag.current){drag.current=null;onPreview(null);}}}
  onClick={e=>e.stopPropagation()}
  onKeyDown={e=>{if(disabled||!['ArrowLeft','ArrowDown','ArrowRight','ArrowUp'].includes(e.key))return;e.preventDefault();e.stopPropagation();const direction=e.key==='ArrowLeft'||e.key==='ArrowDown'?-1:1,value=stepScale(animatedValue(clip,'scale',time),direction,e.shiftKey);if(value!==null&&Math.abs(value-animatedValue(clip,'scale',time))>1e-6){const revision=onStart();onCommit(clip.id,value,project,time,revision);}}}>↘</button>;
}
