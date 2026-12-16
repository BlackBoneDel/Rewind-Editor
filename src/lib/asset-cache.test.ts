import { describe, expect, it } from 'vitest';
import type { Asset } from '../core/project';
import { cachedAssetFile, type CachedAssetMetadata } from './asset-cache';

const asset:Asset={id:'id',name:'clip',kind:'video',duration:1,mime:'video/webm',size:4};
const blob=new Blob(['data']);
const files=()=>new Map([['id',blob]]);
const meta=(kind:Asset['kind']='video',demo=false)=>new Map<string,CachedAssetMetadata>([['id',{kind,demo}]]);
describe('protección de medios del historial',()=>{
  it('reutiliza la misma instancia si coinciden id, tipo y origen',()=>expect(cachedAssetFile(asset,files(),meta())).toBe(blob));
  it('admite el indicador de ejemplo ausente como falso',()=>expect(cachedAssetFile({...asset,demo:false},files(),meta())).toBe(blob));
  it('reutiliza un ejemplo cuando los dos orígenes coinciden',()=>expect(cachedAssetFile({...asset,demo:true},files(),meta('video',true))).toBe(blob));
  it('devuelve ausencia sin consultar metadatos si no hay archivo',()=>expect(cachedAssetFile(asset,new Map(),new Map())).toBeUndefined());
  it('rechaza un archivo normal presentado como ejemplo',()=>expect(()=>cachedAssetFile({...asset,demo:true},files(),meta())).toThrow('otro medio'));
  it('rechaza un ejemplo presentado como archivo normal',()=>expect(()=>cachedAssetFile(asset,files(),meta('video',true))).toThrow('otro medio'));
  it.each(['image','audio'] as const)('rechaza cambiar video a %s',kind=>expect(()=>cachedAssetFile({...asset,kind},files(),meta())).toThrow('otro medio'));
  it('rechaza metadatos ausentes para una clave ya ocupada',()=>expect(()=>cachedAssetFile(asset,files(),new Map())).toThrow('otro medio'));
  it('no confunde identificadores distintos',()=>expect(cachedAssetFile({...asset,id:'otro'},files(),meta())).toBeUndefined());
  it('no altera los mapas durante una consulta válida',()=>{const f=files(),m=meta();cachedAssetFile(asset,f,m);expect(f.size).toBe(1);expect(m.get('id')).toEqual({kind:'video',demo:false});});
  it('no altera los mapas si rechaza un conflicto',()=>{const f=files(),m=meta();expect(()=>cachedAssetFile({...asset,demo:true},f,m)).toThrow();expect(f.get('id')).toBe(blob);expect(m.get('id')).toEqual({kind:'video',demo:false});});
});
