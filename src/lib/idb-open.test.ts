import {afterEach,describe,expect,it,vi} from 'vitest';
import {openEditorDatabase} from './idb-open';
function mock(){
 const close=vi.fn(),abort=vi.fn(),createObjectStore=vi.fn(),db={close,createObjectStore,onversionchange:null},request={result:db,error:null,transaction:null as null|{abort:()=>void},onupgradeneeded:null,onerror:null,onsuccess:null};
 const factory={open:vi.fn(()=>request)};return {db,request,factory:factory as unknown as IDBFactory,close,abort,createObjectStore};
}
afterEach(()=>vi.useRealTimers());
describe('apertura acotada de IndexedDB',()=>{
 it('inicializa almacenes y cierra ante un cambio de versión',async()=>{const m=mock(),pending=openEditorDatabase(m.factory);(m.request.onupgradeneeded as unknown as ()=>void)();(m.request.onsuccess as unknown as ()=>void)();expect(await pending).toBe(m.db);expect(m.createObjectStore.mock.calls.map(call=>call[0])).toEqual(['projects','assets']);(m.db.onversionchange as unknown as ()=>void)();expect(m.close).toHaveBeenCalledTimes(1);});
 it('informa si no existe IndexedDB',async()=>expect(openEditorDatabase(undefined)).rejects.toThrow('no permite'));
 it('propaga el error de apertura',async()=>{const m=mock(),error=new DOMException('denegado','SecurityError');Object.assign(m.request,{error});const pending=openEditorDatabase(m.factory);(m.request.onerror as unknown as ()=>void)();await expect(pending).rejects.toBe(error);});
 it('informa un bloqueo prolongado y cierra una conexión tardía',async()=>{vi.useFakeTimers();const m=mock(),pending=openEditorDatabase(m.factory,1000),result=expect(pending).rejects.toThrow('tardó demasiado');await vi.advanceTimersByTimeAsync(1001);await result;(m.request.onsuccess as unknown as ()=>void)();expect(m.close).toHaveBeenCalledTimes(1);});
 it('aborta una actualización tardía y no crea almacenes',async()=>{vi.useFakeTimers();const m=mock(),pending=openEditorDatabase(m.factory,1000),result=expect(pending).rejects.toThrow('tardó demasiado');await vi.advanceTimersByTimeAsync(1001);await result;m.request.transaction={abort:m.abort};(m.request.onupgradeneeded as unknown as ()=>void)();expect(m.abort).toHaveBeenCalledTimes(1);expect(m.createObjectStore).not.toHaveBeenCalled();});
 it('aborta y comunica si falla la creación de un almacén',async()=>{const m=mock();m.createObjectStore.mockImplementation(()=>{throw new Error('fallo de creación');});m.request.transaction={abort:m.abort};const pending=openEditorDatabase(m.factory);(m.request.onupgradeneeded as unknown as ()=>void)();await expect(pending).rejects.toThrow('fallo de creación');expect(m.abort).toHaveBeenCalledTimes(1);});
 it('cancela una actualización aún pendiente al agotar el tiempo',async()=>{vi.useFakeTimers();const m=mock();m.request.transaction={abort:m.abort};const pending=openEditorDatabase(m.factory,1000),result=expect(pending).rejects.toThrow('tardó demasiado');(m.request.onupgradeneeded as unknown as ()=>void)();await vi.advanceTimersByTimeAsync(1001);await result;expect(m.abort).toHaveBeenCalledTimes(1);});
 it('propaga un error síncrono al solicitar la apertura',async()=>{const factory={open:()=>{throw new Error('no disponible');}} as unknown as IDBFactory;await expect(openEditorDatabase(factory)).rejects.toThrow('no disponible');});
});
