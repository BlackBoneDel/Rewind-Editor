import {describe,it,expect,vi} from 'vitest';
import type {Asset} from '../core/project';
import {loadStartupAsset} from './startup-asset';
const hash='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const asset:Asset={id:'video',name:'video',kind:'video',duration:1,mime:'video/webm',size:3,sha256:hash};
const file=new Blob(['abc']),example=new Blob(['example']);
const demo=async()=>example;
describe('asociación segura al iniciar',()=>{
 it('carga archivo con huella coincidente',async()=>expect(await loadStartupAsset(asset,async()=>file,demo)).toBe(file));
 it('solicita el identificador exacto del proyecto',async()=>{const load=vi.fn(async()=>file);await loadStartupAsset(asset,load,demo);expect(load).toHaveBeenCalledWith('video');});
 it('rechaza archivo con huella distinta',async()=>expect(await loadStartupAsset(asset,async()=>new Blob(['otra']),demo)).toBeUndefined());
 it('no lee ni vincula proyectos antiguos sin huella',async()=>{const load=vi.fn(async()=>file);expect(await loadStartupAsset({...asset,sha256:undefined},load,demo)).toBeUndefined();expect(load).not.toHaveBeenCalled();});
 it('no consulta archivos expresamente desvinculados',async()=>{const load=vi.fn(async()=>file);expect(await loadStartupAsset({...asset,unlinked:true},load,demo)).toBeUndefined();expect(load).not.toHaveBeenCalled();});
 it('un ejemplo desvinculado tampoco se carga',async()=>{const makeDemo=vi.fn(demo);expect(await loadStartupAsset({...asset,demo:true,unlinked:true},async()=>file,makeDemo)).toBeUndefined();expect(makeDemo).not.toHaveBeenCalled();});
 it('carga el ejemplo incluso sin huella',async()=>expect(await loadStartupAsset({...asset,demo:true,sha256:undefined},async()=>file,demo)).toBe(example));
 it('no carga un archivo ausente',async()=>expect(await loadStartupAsset(asset,async()=>undefined,demo)).toBeUndefined());
 it('no carga un valor guardado que no sea Blob',async()=>expect(await loadStartupAsset(asset,async()=>({} as Blob),demo)).toBeUndefined());
 it('propaga errores de lectura para que la UI pueda conservar el proyecto',async()=>expect(loadStartupAsset(asset,async()=>{throw Error('lectura');},demo)).rejects.toThrow('lectura'));
});
