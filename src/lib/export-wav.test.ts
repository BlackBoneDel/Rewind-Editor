import {describe,expect,it} from 'vitest';
import {demoProject} from '../core/project';
import {exportWav} from './export-wav';

describe('límites de exportación WAV',()=>{
 it('rechaza formato no soportado antes de decodificar',async()=>{await expect(exportWav(demoProject(),new Map(),()=>{},new AbortController().signal,undefined,undefined,undefined,{sampleRate:32000 as 44100,channels:2})).rejects.toThrow('Formato WAV');});
 it('rechaza un intervalo vacío',async()=>{await expect(exportWav(demoProject(),new Map(),()=>{},new AbortController().signal,undefined,undefined,{start:1,end:1})).rejects.toThrow('intervalo');});
 it('cancela antes de iniciar decodificación',async()=>{const c=new AbortController();c.abort();await expect(exportWav(demoProject(),new Map(),()=>{},c.signal)).rejects.toMatchObject({name:'AbortError'});});
 it('rechaza un WAV demasiado grande para memoria o para RIFF',async()=>{const p=demoProject();p.clips[0].duration=5000;p.clips[1].duration=5000;await expect(exportWav(p,new Map(),()=>{},new AbortController().signal)).rejects.toThrow('256 MiB');p.clips[0].duration=86400;p.clips[1].duration=86400;await expect(exportWav(p,new Map(),()=>{},new AbortController().signal)).rejects.toThrow('límite de tamaño');});
});
