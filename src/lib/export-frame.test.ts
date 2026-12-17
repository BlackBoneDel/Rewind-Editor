import {describe,expect,it} from 'vitest';
import {demoProject} from '../core/project';
import {exportFrame} from './export-frame';
describe('límites de captura PNG',()=>{
 it('rechaza secuencias vacías y tiempos inválidos',async()=>{const p=demoProject();p.clips=[];await expect(exportFrame(p,new Map(),0,new AbortController().signal)).rejects.toThrow('secuencia con clips');await expect(exportFrame(demoProject(),new Map(),NaN,new AbortController().signal)).rejects.toThrow();});
 it('rechaza dimensiones excesivas antes de crear el lienzo',async()=>{const p=demoProject();p.width=9000;p.height=9000;await expect(exportFrame(p,new Map(),0,new AbortController().signal)).rejects.toThrow('64 megapíxeles');});
 it('acepta cancelación antes de abrir medios',async()=>{const controller=new AbortController();controller.abort();await expect(exportFrame(demoProject(),new Map(),0,controller.signal)).rejects.toMatchObject({name:'AbortError'});});
});
