import {describe,expect,it} from 'vitest';
import {demoProject,projectValid} from './project';
import {markerExportRange,resolveExportRange} from './export-range';
describe('intervalos de exportación',()=>{
 it('usa toda la secuencia o el intervalo solicitado',()=>{const p=demoProject();expect(resolveExportRange(p)).toEqual({start:0,end:8});expect(resolveExportRange(p,{start:1.25,end:6.5})).toEqual({start:1.25,end:6.5});});
 it.each([{start:-1,end:1},{start:0,end:9},{start:1,end:1},{start:2,end:1},{start:NaN,end:1},{start:0,end:Infinity}])('rechaza intervalo inválido %j',r=>{expect(()=>resolveExportRange(demoProject(),r)).toThrow();});
 it('busca los marcadores que rodean el cabezal',()=>{const p=demoProject();p.markers=[1,3,6];expect(markerExportRange(p,2)).toEqual({start:1,end:3});expect(markerExportRange(p,3)).toEqual({start:3,end:6});expect(markerExportRange(p,0)).toBeNull();expect(markerExportRange(p,6)).toBeNull();expect(markerExportRange(p,9)).toBeNull();});
});
describe('estilo del texto',()=>{
 it('acepta valores válidos y conserva predeterminados antiguos',()=>{const p=demoProject();expect(projectValid(p)).toBe(true);p.clips[1].textAlign='left';p.clips[1].fontWeight=400;p.clips[1].italic=true;expect(projectValid(p)).toBe(true);});
 it('rechaza texto inválido o atributos de texto en imagen',()=>{for(const [key,value] of [['textAlign','justify'],['fontWeight',900],['italic','true']] as const){const p=demoProject();(p.clips[1] as unknown as Record<string,unknown>)[key]=value;expect(projectValid(p)).toBe(false);}for(const [key,value] of [['textAlign','left'],['fontWeight',400],['italic',true]] as const){const p=demoProject();(p.clips[0] as unknown as Record<string,unknown>)[key]=value;expect(projectValid(p)).toBe(false);}});
});
