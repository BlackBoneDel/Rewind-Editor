export interface WorkspaceLayout {
 libraryWidth:number;
 inspectorWidth:number;
 timelineHeight:number;
 swapped:boolean;
 timelineTop:boolean;
}
export const DEFAULT_WORKSPACE_LAYOUT:WorkspaceLayout={libraryWidth:272,inspectorWidth:272,timelineHeight:272,swapped:false,timelineTop:false};
export const PANEL_MIN_WIDTH=190;
export const PANEL_MAX_WIDTH=500;
export const TIMELINE_MIN_HEIGHT=180;
export const TIMELINE_MAX_HEIGHT=500;
export function boundPanelSize(value:number,min:number,max:number):number {
 return Number.isFinite(value)?Math.round(Math.max(min,Math.min(max,value))):min;
}
/** Una preferencia corrupta no debe impedir abrir el editor. */
export function parseWorkspaceLayout(text:string|null):WorkspaceLayout {
 try{
  const value:unknown=text?JSON.parse(text):null;
  if(!value||typeof value!=='object'||Array.isArray(value))return {...DEFAULT_WORKSPACE_LAYOUT};
  const p=value as Record<string,unknown>,number=(key:string,fallback:number,min:number,max:number)=>typeof p[key]==='number'&&Number.isFinite(p[key])?boundPanelSize(p[key] as number,min,max):fallback;
  return {libraryWidth:number('libraryWidth',DEFAULT_WORKSPACE_LAYOUT.libraryWidth,PANEL_MIN_WIDTH,PANEL_MAX_WIDTH),inspectorWidth:number('inspectorWidth',DEFAULT_WORKSPACE_LAYOUT.inspectorWidth,PANEL_MIN_WIDTH,PANEL_MAX_WIDTH),timelineHeight:number('timelineHeight',DEFAULT_WORKSPACE_LAYOUT.timelineHeight,TIMELINE_MIN_HEIGHT,TIMELINE_MAX_HEIGHT),swapped:typeof p.swapped==='boolean'?p.swapped:false,timelineTop:typeof p.timelineTop==='boolean'?p.timelineTop:false};
 }catch{return {...DEFAULT_WORKSPACE_LAYOUT};}
}
