import {describe,it,expect,vi} from 'vitest';
import {demoProject,type Asset} from '../core/project';
import {fingerprint} from './fingerprint';
import {prepareOpenProject} from './open-project';

const blob=new Blob(['abc'],{type:'video/webm'});
const digest='ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad';
const asset:Asset={id:'video',name:'video',kind:'video',duration:1,mime:'video/webm',size:3,sha256:digest};
const base=()=>{const p=demoProject();p.assets=[asset];p.clips=[{...p.clips[0],kind:'video',assetId:'video'}];return p;};
const empty=new Map<string,Blob>(),meta=new Map();
const missing=async()=>undefined, demo=async()=>new Blob(['demo']), id=()=> 'new-id';

describe('huella incremental',()=>{
 it('calcula el vector SHA-256 conocido',async()=>expect(await fingerprint(blob)).toBe(digest));
 it('calcula la huella vacía',async()=>expect(await fingerprint(new Blob())).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'));
 it('procesa fragmentos múltiples sin cambiar el resultado',async()=>{const data=new Uint8Array(200000).fill(17);expect(await fingerprint(new Blob([data]))).toBe(await fingerprint(new Blob([data.slice(0,100000),data.slice(100000)])));});
});
describe('apertura de JSON y medios',()=>{
 it('vincula un archivo persistente cuya huella coincide',async()=>{const r=await prepareOpenProject(base(),empty,meta,async key=>key==='video'?blob:undefined,demo,id);expect(r.files.get('video')).toBe(blob);expect(r.project.assets[0].id).toBe('video');expect(r.unlinked).toBe(0);});
 it('vincula un archivo en caché si coincide su huella',async()=>{const load=vi.fn(missing);const r=await prepareOpenProject(base(),new Map([['video',blob]]),new Map([['video',{kind:'video' as const,demo:false}]]),load,demo,id);expect(r.files.get('video')).toBe(blob);expect(load).not.toHaveBeenCalled();});
 it('no vincula un archivo persistente diferente con el mismo id',async()=>{const r=await prepareOpenProject(base(),empty,meta,async key=>key==='video'?new Blob(['other']):undefined,demo,id);expect(r.files.size).toBe(0);expect(r.project.assets[0]).toMatchObject({id:'new-id',unlinked:true});expect(r.project.clips[0].assetId).toBe('new-id');expect(r.unlinked).toBe(1);});
 it('no vincula un archivo de caché con huella diferente ni cambia el original',async()=>{const p=base();p.assets[0]={...asset,sha256:'0'.repeat(64)};const f=new Map([['video',blob]]);const r=await prepareOpenProject(p,f,new Map([['video',{kind:'video' as const,demo:false}]]),missing,demo,id);expect(r.project.assets[0].unlinked).toBe(true);expect(f.get('video')).toBe(blob);expect(p.clips[0].assetId).toBe('video');});
 it('un proyecto antiguo sin huella exige vinculación aunque el id exista',async()=>{const p=base();p.assets[0]={...asset,sha256:undefined};const r=await prepareOpenProject(p,empty,meta,async key=>key==='video'?blob:undefined,demo,id);expect(r.project.assets[0]).toMatchObject({id:'new-id',unlinked:true});expect(r.files.size).toBe(0);});
 it('no consulta el identificador antiguo cuando el JSON carece de huella',async()=>{const p=base();p.assets[0]={...asset,sha256:undefined};const load=vi.fn(async (key:string)=>key==='video'?blob:undefined);await prepareOpenProject(p,empty,meta,load,demo,id);expect(load).not.toHaveBeenCalledWith('video');expect(load).toHaveBeenCalledWith('new-id');});
 it('respeta un medio que ya estaba explícitamente desvinculado',async()=>{const p=base();p.assets[0]={...asset,unlinked:true};const r=await prepareOpenProject(p,empty,meta,async key=>key==='video'?blob:undefined,demo,id);expect(r.files.size).toBe(0);expect(r.project.assets[0].unlinked).toBe(true);});
 it('un medio ausente queda sin vincular',async()=>{const r=await prepareOpenProject(base(),empty,meta,missing,demo,id);expect(r.unlinked).toBe(1);expect(r.project.clips[0].assetId).toBe('new-id');});
 it('carga el ejemplo incluido sin huella',async()=>{const p=demoProject();const r=await prepareOpenProject(p,empty,meta,missing,demo,id);expect(await r.files.get('demo-coast')?.text()).toBe('demo');expect(r.unlinked).toBe(0);});
 it('rechaza un id nuevo ya reservado en el propio proyecto',async()=>expect(prepareOpenProject(base(),empty,meta,missing,demo,()=> 'video')).rejects.toThrow('identificador seguro'));
 it('rechaza un id nuevo en caché',async()=>expect(prepareOpenProject(base(),new Map([['new-id',blob]]),meta,missing,demo,id)).rejects.toThrow('identificador seguro'));
 it('rechaza un id nuevo que ya existe en almacenamiento',async()=>expect(prepareOpenProject(base(),empty,meta,async key=>key==='new-id'?blob:undefined,demo,id)).rejects.toThrow('identificador seguro'));
 it('rechaza un id nuevo vacío',async()=>expect(prepareOpenProject(base(),empty,meta,missing,demo,()=> '')).rejects.toThrow('identificador seguro'));
 it('no reutiliza un recurso de otro tipo con el mismo id',async()=>expect(prepareOpenProject(base(),new Map([['video',blob]]),new Map([['video',{kind:'audio' as const,demo:false}]]),missing,demo,id)).rejects.toThrow('otro medio'));
 it('propaga fallos de almacenamiento sin modificar el proyecto',async()=>{const p=base(),copy=structuredClone(p);await expect(prepareOpenProject(p,empty,meta,async()=>{throw new Error('disco');},demo,id)).rejects.toThrow('disco');expect(p).toEqual(copy);});
 it('reasigna referencias cuyo identificador antiguo es vacío',async()=>{const p=base();p.assets=[{...asset,id:''}];p.clips=[{...p.clips[0],assetId:''}];const r=await prepareOpenProject(p,empty,meta,missing,demo,id);expect(r.project.assets[0].id).toBe('new-id');expect(r.project.clips[0].assetId).toBe('new-id');});
 it('mantiene los clips de texto sin cambios',async()=>{const p=base();p.clips.push(demoProject().clips[1]);const r=await prepareOpenProject(p,empty,meta,missing,demo,id);expect(r.project.clips[1]).toEqual(p.clips[1]);});
});
