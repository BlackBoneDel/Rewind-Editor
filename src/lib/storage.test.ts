import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoProject } from '../core/project';
import { deleteAsset, loadAsset, loadProject, recoverPreviousProject, saveAsset, saveProject, storageMessage } from './storage';

const DB='rewind-editor';
async function reset() { await new Promise<void>((resolve,reject)=>{const req=indexedDB.deleteDatabase(DB);req.onsuccess=()=>resolve();req.onerror=()=>reject(req.error);}); }
async function database() {return new Promise<IDBDatabase>((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}
async function read(key:IDBValidKey) {const db=await database();try{return await new Promise<unknown>((resolve,reject)=>{const tx=db.transaction('projects'),req=tx.objectStore('projects').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}}
async function write(key:IDBValidKey,value:unknown) {const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(value,key);tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
async function keys() {const db=await database();try{return await new Promise<IDBValidKey[]>((resolve,reject)=>{const req=db.transaction('projects').objectStore('projects').getAllKeys();req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});}finally{db.close();}}
function named(name:string){return {...demoProject(),name};}

beforeEach(async()=>{await reset();vi.stubGlobal('navigator',{storage:{}});});
afterEach(()=>vi.restoreAllMocks());

describe('versiones de proyecto en IndexedDB',()=>{
  it('no devuelve un proyecto cuando no existe',async()=>expect(await loadProject()).toBeUndefined());
  it('guarda la primera versión sin inventar una anterior',async()=>{const a=named('A');await saveProject(a);expect(await loadProject()).toEqual(a);expect(await read('previous')).toBeUndefined();});
  it('guarda la versión inmediatamente anterior',async()=>{const a=named('A'),b=named('B');await saveProject(a);await saveProject(b);expect(await loadProject()).toEqual(b);expect(await read('previous')).toEqual(a);});
  it('actualiza la versión anterior en cada cambio',async()=>{await saveProject(named('A'));await saveProject(named('B'));await saveProject(named('C'));expect(await read('previous')).toEqual(named('B'));});
  it('no rota la versión anterior al guardar el mismo proyecto',async()=>{const a=named('A'),b=named('B');await saveProject(a);await saveProject(b);await saveProject(structuredClone(b));expect(await read('previous')).toEqual(a);});
  it('detecta cambios en clips aunque el nombre no cambie',async()=>{const a=named('A'),b=structuredClone(a);b.clips[0].duration=4;await saveProject(a);await saveProject(b);expect(await read('previous')).toEqual(a);expect(await read('current')).toEqual(b);});
  it('congela los datos al iniciar el guardado aunque cambie el objeto antes de confirmarse',async()=>{const a=named('A');const saving=saveProject(a);a.name='mutado';a.clips[0].duration=3;await saving;const saved=await loadProject();expect(saved?.name).toBe('A');expect(saved?.clips[0].duration).toBe(8);});
  it('captura un nuevo estado antes de resolver la versión previa',async()=>{await saveProject(named('A'));const b=named('B');const saving=saveProject(b);b.name='C';await saving;expect((await loadProject())?.name).toBe('B');expect((await read('previous') as {name:string}).name).toBe('A');});
  it('almacena instantáneas independientes de las mutaciones posteriores',async()=>{const a=named('A');await saveProject(a);a.name='cambiado';expect((await loadProject())?.name).toBe('A');});
  it('rechaza un proyecto nuevo inválido sin modificar el guardado',async()=>{const a=named('A');await saveProject(a);await expect(saveProject({...a,fps:0})).rejects.toThrow('no es válido');expect(await loadProject()).toEqual(a);});
  it('no sustituye un proyecto guardado inválido',async()=>{await saveProject(named('A'));await write('current',{version:999});await expect(saveProject(named('B'))).rejects.toThrow('no se sobrescribirá');expect(await read('current')).toEqual({version:999});});
  it('no cambia la instantánea anterior al detectar un guardado inválido',async()=>{await saveProject(named('A'));await saveProject(named('B'));await write('current',{version:999});await expect(saveProject(named('C'))).rejects.toThrow();expect(await read('previous')).toEqual(named('A'));});
  it('no sustituye la versión actual si falla su escritura',async()=>{const a=named('A');await saveProject(a);const original=IDBObjectStore.prototype.put;vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='current')throw new DOMException('cuota','QuotaExceededError');return original.call(this,value,key!);});await expect(saveProject(named('B'))).rejects.toMatchObject({name:'QuotaExceededError'});expect(await read('current')).toEqual(a);expect(await read('previous')).toBeUndefined();});
  it('no cambia el proyecto si falla la escritura de la versión anterior',async()=>{const a=named('A');await saveProject(a);vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(()=>{throw new Error('fallo');});await expect(saveProject(named('B'))).rejects.toThrow('fallo');expect(await read('current')).toEqual(a);});
  it('revierte ambas escrituras si la transacción se aborta antes de confirmar',async()=>{const a=named('A');await saveProject(a);const orig=IDBObjectStore.prototype.put;vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){const request=orig.call(this,value,key!);if(key==='current')queueMicrotask(()=>this.transaction.abort());return request;});await expect(saveProject(named('B'))).rejects.toThrow();expect(await read('current')).toEqual(a);expect(await read('previous')).toBeUndefined();});
  it('no sobrescribe al fallar la serialización de un proyecto cíclico',async()=>{const a=named('A');await saveProject(a);const b=named('B') as typeof a & {cycle?:unknown};b.cycle=b;await expect(saveProject(b)).rejects.toThrow();expect(await read('current')).toEqual(a);});
});

describe('recuperación de la versión anterior',()=>{
  it('rechaza la recuperación cuando no hay versión anterior',async()=>{await saveProject(named('A'));await expect(recoverPreviousProject()).rejects.toThrow('No hay una versión anterior válida');expect(await read('current')).toEqual(named('A'));});
  it('rechaza una versión anterior corrupta',async()=>{await saveProject(named('A'));await write('previous',{version:999});await expect(recoverPreviousProject()).rejects.toThrow('No hay una versión anterior válida');expect(await read('current')).toEqual(named('A'));});
  it('recupera el proyecto anterior y archiva el actual',async()=>{const a=named('A'),b=named('B');await saveProject(a);await saveProject(b);await recoverPreviousProject();expect(await loadProject()).toEqual(a);const archived=(await keys()).filter(k=>String(k).startsWith('recovery-'));expect(archived).toHaveLength(1);expect(await read(archived[0])).toEqual(b);expect(await read('previous')).toEqual(a);});
  it('conserva el proyecto inválido antes de recuperar la instantánea',async()=>{await saveProject(named('A'));await saveProject(named('B'));const damaged={version:999,name:'dañado'};await write('current',damaged);await recoverPreviousProject();expect(await loadProject()).toEqual(named('A'));const archived=(await keys()).find(k=>String(k).startsWith('recovery-'))!;expect(await read(archived)).toEqual(damaged);});
  it('recupera una versión previa aunque falte el valor actual',async()=>{await saveProject(named('A'));await write('previous',named('B'));const db=await database();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('projects','readwrite');tx.objectStore('projects').delete('current');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});db.close();await recoverPreviousProject();expect(await loadProject()).toEqual(named('B'));expect((await keys()).filter(k=>String(k).startsWith('recovery-'))).toHaveLength(0);});
  it('no reemplaza el actual si archivar falla',async()=>{await saveProject(named('A'));await saveProject(named('B'));vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(()=>{throw new DOMException('cuota','QuotaExceededError');});await expect(recoverPreviousProject()).rejects.toMatchObject({name:'QuotaExceededError'});expect(await read('current')).toEqual(named('B'));expect(await read('previous')).toEqual(named('A'));});
  it('no reemplaza el actual si la escritura de la recuperación falla',async()=>{await saveProject(named('A'));await saveProject(named('B'));const orig=IDBObjectStore.prototype.put;vi.spyOn(IDBObjectStore.prototype,'put').mockImplementation(function(this:IDBObjectStore,value,key){if(key==='current')throw new Error('fallo de escritura');return orig.call(this,value,key!);});await expect(recoverPreviousProject()).rejects.toThrow('fallo de escritura');expect(await read('current')).toEqual(named('B'));expect((await keys()).filter(k=>String(k).startsWith('recovery-'))).toHaveLength(0);});
  it('un identificador de archivo repetido no sobrescribe una recuperación anterior',async()=>{vi.spyOn(crypto,'randomUUID').mockReturnValue('fijo' as `${string}-${string}-${string}-${string}-${string}`);await saveProject(named('A'));await saveProject(named('B'));await recoverPreviousProject();await saveProject(named('C'));await expect(recoverPreviousProject()).rejects.toBeDefined();expect(await read('current')).toEqual(named('C'));expect((await read('recovery-fijo') as {name:string}).name).toBe('B');});
  it('la recuperación posterior no borra los archivos de recuperación previos',async()=>{await saveProject(named('A'));await saveProject(named('B'));await recoverPreviousProject();await recoverPreviousProject();expect((await keys()).filter(k=>String(k).startsWith('recovery-'))).toHaveLength(2);});
});

describe('almacenamiento alternativo de medios',()=>{
  it('guarda y carga un medio en IndexedDB sin OPFS',async()=>{const b=new Blob(['prueba']);await saveAsset('a',b);expect(await (await loadAsset('a'))?.text()).toBe('prueba');});
  it('lee medios usando una transacción de solo lectura',async()=>{await saveAsset('a',new Blob(['a']));const transaction=vi.spyOn(IDBDatabase.prototype,'transaction');await loadAsset('a');expect(transaction).toHaveBeenCalledWith('assets','readonly');});
  it('devuelve ausencia para un medio desconocido',async()=>expect(await loadAsset('ausente')).toBeUndefined());
  it('rechaza un identificador persistente repetido sin sustituir el medio',async()=>{await saveAsset('a',new Blob(['original']));await expect(saveAsset('a',new Blob(['nuevo']))).rejects.toThrow('identificador seguro');expect(await (await loadAsset('a'))?.text()).toBe('original');});
  it('serializa dos escrituras simultáneas de un mismo identificador',async()=>{const results=await Promise.allSettled([saveAsset('a',new Blob(['primero'])),saveAsset('a',new Blob(['segundo']))]);expect(results.map(r=>r.status)).toEqual(['fulfilled','rejected']);expect(await (await loadAsset('a'))?.text()).toBe('primero');});
  it('serializa escrituras simultáneas al mismo ID en OPFS',async()=>{
    const data=new Map<string,Blob>();
    const directory={getFileHandle:async (id:string,options?:{create?:boolean})=>{
      if(!data.has(id)){if(!options?.create)throw new DOMException('no existe','NotFoundError');data.set(id,new Blob());}
      return {getFile:async()=>data.get(id)!,createWritable:async()=>{const chunks:Uint8Array<ArrayBuffer>[]=[];return new WritableStream<Uint8Array>({write(chunk){chunks.push(Uint8Array.from(chunk));},close(){data.set(id,new Blob(chunks));}});}};
    },removeEntry:async(id:string)=>{data.delete(id);}};
    vi.stubGlobal('navigator',{storage:{getDirectory:async()=>({getDirectoryHandle:async()=>directory})}});
    const results=await Promise.allSettled([saveAsset('same',new Blob(['primero'])),saveAsset('same',new Blob(['segundo']))]);
    expect(results.map(r=>r.status)).toEqual(['fulfilled','rejected']);expect(await data.get('same')?.text()).toBe('primero');
  });
  it('una colisión no impide guardar posteriormente otro identificador',async()=>{await saveAsset('a',new Blob(['original']));await expect(saveAsset('a',new Blob(['nuevo']))).rejects.toThrow();await saveAsset('b',new Blob(['otro']));expect(await (await loadAsset('b'))?.text()).toBe('otro');});
  it('elimina el medio de IndexedDB',async()=>{await saveAsset('a',new Blob(['a']));await deleteAsset('a');expect(await loadAsset('a')).toBeUndefined();});
  it('eliminar un medio ausente es idempotente',async()=>{await expect(deleteAsset('no-existe')).resolves.toBeUndefined();});
  it('reintenta con bytes cuando IndexedDB no admite clonar Blob y conserva el tipo',async()=>{
    const add=IDBObjectStore.prototype.add;
    vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(function(this:IDBObjectStore,value,key){if(value instanceof Blob)throw new DOMException('Error preparing Blob/File data to be stored in object store','UnknownError');return add.call(this,value,key!);});
    const blob=new Blob(['prueba de compatibilidad'],{type:'video/webm'});await saveAsset('binary',blob);const restored=await loadAsset('binary');expect(await restored?.text()).toBe('prueba de compatibilidad');expect(restored?.type).toBe('video/webm');
  });
  it('reconstruye medios vacíos y de varios fragmentos sin alterar los bytes',async()=>{
    const add=IDBObjectStore.prototype.add;vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(function(this:IDBObjectStore,value,key){if(value instanceof Blob)throw new Error('Error preparing Blob/File data to be stored in object store');return add.call(this,value,key!);});
    await saveAsset('empty',new Blob([],{type:'audio/wav'}));expect((await loadAsset('empty'))?.size).toBe(0);const input=new Uint8Array(1024*1024+7);input[0]=23;input[1024*1024]=45;input[input.length-1]=67;await saveAsset('chunks',new Blob([input]));const output=new Uint8Array(await (await loadAsset('chunks'))!.arrayBuffer());expect(output.length).toBe(input.length);expect(output.every((value,index)=>value===input[index])).toBe(true);
  });
  it('la alternativa no sobrescribe un medio existente',async()=>{
    const add=IDBObjectStore.prototype.add;vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(function(this:IDBObjectStore,value,key){if(value instanceof Blob)throw new Error('Error preparing Blob/File data to be stored in object store');return add.call(this,value,key!);});
    await saveAsset('same',new Blob(['original']));await expect(saveAsset('same',new Blob(['nuevo']))).rejects.toThrow('identificador seguro');expect(await (await loadAsset('same'))?.text()).toBe('original');
  });
  it('la alternativa rechaza más de 64 MiB antes de leer el contenido',async()=>{
    const add=IDBObjectStore.prototype.add;vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(function(this:IDBObjectStore,value,key){if(value instanceof Blob)throw new Error('Error preparing Blob/File data to be stored in object store');return add.call(this,value,key!);});
    const large=new Blob(['sin asignar 64 MiB']);Object.defineProperty(large,'size',{value:64*1024*1024+1});await expect(saveAsset('large',large)).rejects.toThrow('64 MiB');expect(await loadAsset('large')).toBeUndefined();
  });
  it('no usa la alternativa para fallos de cuota',async()=>{const add=vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(()=>{throw new DOMException('cuota','QuotaExceededError');});await expect(saveAsset('quota',new Blob(['x']))).rejects.toMatchObject({name:'QuotaExceededError'});expect(add).toHaveBeenCalledTimes(1);expect(await loadAsset('quota')).toBeUndefined();});
  it('no deja medio parcial cuando falla la escritura binaria',async()=>{vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation((_value)=>{throw new Error(_value instanceof Blob?'Error preparing Blob/File data to be stored in object store':'fallo binario');});await expect(saveAsset('failed',new Blob(['x']))).rejects.toThrow('fallo binario');expect(await loadAsset('failed')).toBeUndefined();});
  it('rechaza datos binarios locales truncados en vez de devolver un archivo parcial',async()=>{await loadAsset('missing');const db=await database();await new Promise<void>((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').add({format:'rewind-binary-asset-v1',type:'text/plain',size:3,chunks:[new Uint8Array([1,2]).buffer]},'bad');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});db.close();await expect(loadAsset('bad')).rejects.toThrow('no es válido');await expect(saveAsset('bad',new Blob(['otro']))).rejects.toThrow('no es válido');});
  it('rechaza una representación binaria sin fragmentos aunque declare datos',async()=>{await loadAsset('missing');const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').add({format:'rewind-binary-asset-v1',type:'video/webm',size:3,chunks:[]},'bad-count');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}finally{db.close();}await expect(loadAsset('bad-count')).rejects.toThrow('no es válido');});
  it.each([
    ['formato', {format:'otro',type:'video/webm',size:3,chunks:[new ArrayBuffer(3)]}],
    ['tipo', {format:'rewind-binary-asset-v1',type:2,size:3,chunks:[new ArrayBuffer(3)]}],
    ['tamaño negativo', {format:'rewind-binary-asset-v1',type:'video/webm',size:-1,chunks:[]}],
    ['tamaño decimal', {format:'rewind-binary-asset-v1',type:'video/webm',size:1.5,chunks:[new ArrayBuffer(1)]}],
    ['tamaño inseguro', {format:'rewind-binary-asset-v1',type:'video/webm',size:Number.MAX_SAFE_INTEGER+1,chunks:[]}],
    ['tamaño excesivo', {format:'rewind-binary-asset-v1',type:'video/webm',size:64*1024*1024+1,chunks:[]}],
    ['fragmentos ausentes', {format:'rewind-binary-asset-v1',type:'video/webm',size:3}],
    ['fragmentos no matriz', {format:'rewind-binary-asset-v1',type:'video/webm',size:3,chunks:'abc'}],
    ['fragmento null', {format:'rewind-binary-asset-v1',type:'video/webm',size:3,chunks:[null]}],
    ['fragmento typed array', {format:'rewind-binary-asset-v1',type:'video/webm',size:3,chunks:[new Uint8Array(3)]}],
    ['fragmento corto', {format:'rewind-binary-asset-v1',type:'video/webm',size:3,chunks:[new ArrayBuffer(2)]}],
    ['fragmento largo', {format:'rewind-binary-asset-v1',type:'video/webm',size:3,chunks:[new ArrayBuffer(4)]}],
    ['fragmentos extra', {format:'rewind-binary-asset-v1',type:'video/webm',size:0,chunks:[new ArrayBuffer(0)]}],
    ['fragmentos insuficientes', {format:'rewind-binary-asset-v1',type:'video/webm',size:1024*1024+1,chunks:[new ArrayBuffer(1024*1024)]}],
  ])('rechaza la representación binaria inválida: %s',async (_label,value)=>{
    await loadAsset('missing');const db=await database();try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').add(value,'invalid');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}finally{db.close();}
    await expect(loadAsset('invalid')).rejects.toThrow('no es válido');
  });
  it('rechaza una representación completa pero mayor de 64 MiB',async()=>{
    await loadAsset('missing');const db=await database(),full=new ArrayBuffer(1024*1024),chunks=[...Array.from({length:64},()=>full),new ArrayBuffer(1)];
    try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').add({format:'rewind-binary-asset-v1',type:'video/webm',size:64*1024*1024+1,chunks},'too-large');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}finally{db.close();}
    await expect(loadAsset('too-large')).rejects.toThrow('no es válido');
  });
  it.each([0,1,2])('rechaza un hueco en el fragmento %i de un medio guardado',async missing=>{
    await loadAsset('missing');const db=await database();const chunks:ArrayBuffer[]=[new ArrayBuffer(1024*1024),new ArrayBuffer(1024*1024),new ArrayBuffer(3)];delete chunks[missing];
    try{await new Promise<void>((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').add({format:'rewind-binary-asset-v1',type:'video/webm',size:2*1024*1024+3,chunks},'sparse');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});}finally{db.close();}
    await expect(loadAsset('sparse')).rejects.toThrow('no es válido');await expect(saveAsset('sparse',new Blob(['otro']))).rejects.toThrow('no es válido');
  });
  it('elimina medios de la alternativa binaria',async()=>{const add=IDBObjectStore.prototype.add;vi.spyOn(IDBObjectStore.prototype,'add').mockImplementation(function(this:IDBObjectStore,value,key){if(value instanceof Blob)throw new Error('Error preparing Blob/File data to be stored in object store');return add.call(this,value,key!);});await saveAsset('binary',new Blob(['x']));await deleteAsset('binary');expect(await loadAsset('binary')).toBeUndefined();});
  it('presenta un mensaje específico para cuota',()=>expect(storageMessage(new DOMException('full','QuotaExceededError'))).toContain('espacio'));
  it('presenta el mensaje de errores ordinarios',()=>expect(storageMessage(new Error('error específico'))).toBe('error específico'));
});
