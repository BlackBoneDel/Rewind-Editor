import {describe,expect,it} from 'vitest';
import {acquireEditorLock} from './lock';

describe('coordinación de escritura',()=>{
  it('identifica navegadores sin Web Locks',async()=>{expect((await acquireEditorLock(undefined)).mode).toBe('uncoordinated');});
  it('adquiere y libera el bloqueo',async()=>{
    let released=false;
    const manager={request:(_name:unknown,_opts:unknown,callback:(lock:object)=>Promise<void>)=>Promise.resolve(callback({})).then(()=>{released=true;})} as unknown as LockManager;
    const lock=await acquireEditorLock(manager);expect(lock.mode).toBe('owner');expect(released).toBe(false);lock.release();await new Promise(resolve=>setTimeout(resolve,0));expect(released).toBe(true);
  });
  it('no toma el bloqueo si otra pestaña lo tiene',async()=>{
    const manager={request:(_name:unknown,_opts:unknown,callback:(lock:null)=>void)=>Promise.resolve(callback(null))} as unknown as LockManager;
    expect((await acquireEditorLock(manager)).mode).toBe('readonly');
  });
  it('falla en modo de solo lectura ante un error de bloqueo',async()=>{
    const manager={request:()=>Promise.reject(new Error('bloqueo fallido'))} as unknown as LockManager;
    expect((await acquireEditorLock(manager)).mode).toBe('readonly');
  });
});
