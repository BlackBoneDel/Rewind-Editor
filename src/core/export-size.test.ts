import {describe,expect,it} from 'vitest';
import {exportVideoSize} from './export-size';
describe('resolución WebM',()=>{
 it('calcula dimensiones horizontales, verticales y cuadradas',()=>{expect(exportVideoSize({width:1920,height:1080},720)).toEqual({width:1280,height:720});expect(exportVideoSize({width:1080,height:1920},1920)).toEqual({width:1080,height:1920});expect(exportVideoSize({width:1080,height:1080},720)).toEqual({width:720,height:720});});
 it('ajusta ancho impar y mantiene un mínimo de dos píxeles',()=>{expect(exportVideoSize({width:101,height:100},100)).toEqual({width:102,height:100});expect(exportVideoSize({width:1,height:1000},2)).toEqual({width:2,height:2});});
});
