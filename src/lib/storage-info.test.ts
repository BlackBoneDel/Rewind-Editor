import {describe,it,expect,vi} from 'vitest';
import {formatStorageBytes,readStorageInfo} from './storage-info';
const signal=()=>new AbortController().signal;
describe('información del almacenamiento local',()=>{
 it('lee persistencia y estimaciones sin mezclarlas',async()=>{const info=await readStorageInfo({persisted:async()=>true,estimate:async()=>({usage:1024,quota:4096})},signal());expect(info).toEqual({persistent:true,usage:1024,quota:4096});});
 it('trata errores, falta de API y valores inválidos como desconocidos',async()=>{expect(await readStorageInfo(undefined,signal())).toEqual({persistent:null,usage:null,quota:null});expect(await readStorageInfo({persisted:async()=>{throw Error('no');},estimate:async()=>({usage:NaN,quota:0})},signal())).toEqual({persistent:null,usage:null,quota:null});});
 it('respeta la cancelación',async()=>{const c=new AbortController();c.abort();await expect(readStorageInfo(undefined,c.signal)).rejects.toMatchObject({name:'AbortError'});});
 it('no espera indefinidamente una consulta bloqueada',async()=>{vi.useFakeTimers();try{const pending=readStorageInfo({persisted:()=>new Promise(()=>{}),estimate:async()=>({usage:10,quota:100})},signal());await vi.advanceTimersByTimeAsync(5001);expect(await pending).toEqual({persistent:null,usage:10,quota:100});}finally{vi.useRealTimers();}});
 it('presenta unidades binarias y rechaza cantidades imposibles',()=>{expect(formatStorageBytes(0)).toBe('0 B');expect(formatStorageBytes(1536)).toBe('1.5 KiB');expect(formatStorageBytes(1024**3)).toBe('1.0 GiB');expect(()=>formatStorageBytes(NaN)).toThrow();});
});
