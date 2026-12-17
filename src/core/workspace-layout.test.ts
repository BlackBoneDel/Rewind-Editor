import {describe,expect,it} from 'vitest';
import {boundPanelSize,DEFAULT_WORKSPACE_LAYOUT,parseWorkspaceLayout} from './workspace-layout';
describe('preferencias de paneles',()=>{
 it('recupera medidas y posiciones válidas',()=>expect(parseWorkspaceLayout('{"libraryWidth":320,"inspectorWidth":250,"timelineHeight":410,"swapped":true,"timelineTop":true}')).toEqual({libraryWidth:320,inspectorWidth:250,timelineHeight:410,swapped:true,timelineTop:true}));
 it('recorta medidas fuera de rango y redondea',()=>expect(parseWorkspaceLayout('{"libraryWidth":9999,"inspectorWidth":190.6,"timelineHeight":-2}')).toEqual({...DEFAULT_WORKSPACE_LAYOUT,libraryWidth:500,inspectorWidth:191,timelineHeight:180}));
 it.each([null,'','null','[]','no válido','{"libraryWidth":1e400,"inspectorWidth":"300","timelineHeight":null,"swapped":"true"}'])('tolera datos corruptos o inválidos: %s',data=>expect(parseWorkspaceLayout(data)).toEqual(DEFAULT_WORKSPACE_LAYOUT));
 it('devuelve una copia independiente de los valores iniciales',()=>{const state=parseWorkspaceLayout(null);state.libraryWidth=400;expect(DEFAULT_WORKSPACE_LAYOUT.libraryWidth).toBe(272);});
 it('no deja pasar valores no finitos',()=>{expect(boundPanelSize(NaN,190,500)).toBe(190);expect(boundPanelSize(Infinity,190,500)).toBe(190);});
});
