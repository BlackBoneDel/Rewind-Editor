import {afterEach,describe,expect,it,vi} from 'vitest';
import {requirePersonWebGL} from './person-webgl';
afterEach(()=>vi.unstubAllGlobals());
describe('capacidades de WebGL para segmentación',()=>{
 it('informa cuando faltan lienzos en workers',()=>{vi.stubGlobal('OffscreenCanvas',undefined);expect(requirePersonWebGL).toThrow(/no admite lienzos en workers/);});
 it('informa cuando no hay WebGL',()=>{vi.stubGlobal('OffscreenCanvas',class{getContext(){return null;}});expect(requirePersonWebGL).toThrow(/requiere WebGL en un worker/);});
 it('acepta WebGL 1 de respaldo y libera el contexto de prueba',()=>{const lose=vi.fn(),getContext=vi.fn((kind:string)=>kind==='webgl'?{getExtension:()=>({loseContext:lose})}:null);vi.stubGlobal('OffscreenCanvas',class{getContext=getContext;});expect(()=>requirePersonWebGL()).not.toThrow();expect(getContext.mock.calls.map(call=>call[0])).toEqual(['webgl2','webgl']);expect(lose).toHaveBeenCalledOnce();});
});
