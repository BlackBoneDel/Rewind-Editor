import { projectValid, type Project } from '../core/project';

const DB = 'rewind-editor';
const CURRENT = 'current';
const PREVIOUS = 'previous';
const LEGACY_PROJECT = 'legacy';
const PROJECT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validProjectId(id:string):boolean { return id === LEGACY_PROJECT || PROJECT_ID.test(id); }
function projectKeys(id:string) {
  if(!validProjectId(id))throw new Error('Identificador de proyecto inválido.');
  return id===LEGACY_PROJECT ? {current:CURRENT,previous:PREVIOUS,recovery:'recovery-'} : {current:`project:${id}:current`,previous:`project:${id}:previous`,recovery:`project:${id}:recovery-`};
}
function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('projects');
      request.result.createObjectStore('assets');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function perform<T>(store: string, mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction(store, mode); } catch (error) { db.close(); reject(error); return; }
    let result: T;
    let requestError: DOMException | null = null;
    tx.oncomplete = () => { db.close(); resolve(result); };
    tx.onabort = () => { db.close(); reject(tx.error ?? requestError ?? new Error('Transacción cancelada.')); };
    tx.onerror = () => { requestError ??= tx.error; };
    try {
      const req = work(tx.objectStore(store));
      req.onsuccess = () => { result = req.result; };
      req.onerror = () => { requestError = req.error; };
    } catch (error) {
      try { tx.abort(); } catch { /* la transacción ya terminó */ }
      db.close(); reject(error);
    }
  });
}

/** Guarda el estado y la versión anterior de forma atómica en el mismo almacén. */
export async function saveProject(project: Project, id=LEGACY_PROJECT): Promise<void> {
  const keys=projectKeys(id);
  if (!projectValid(project)) throw new Error('El proyecto no es válido y no se guardó.');
  // Congela la versión antes de esperar la apertura de IndexedDB.
  const snapshot = structuredClone(project);
  const serialized = JSON.stringify(snapshot);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction('projects', 'readwrite'); } catch (error) { db.close(); reject(error); return; }
    let error: unknown;
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = () => { db.close(); reject(error ?? tx.error ?? new Error('No se pudo guardar el proyecto.')); };
    const store = tx.objectStore('projects');
    const request = store.get(keys.current);
    request.onerror = () => { error = request.error; };
    request.onsuccess = () => {
      try {
        const old: unknown = request.result;
        if (old !== undefined) {
          if (!projectValid(old)) throw new Error('El proyecto guardado cambió y no es válido; no se sobrescribirá.');
          if (JSON.stringify(old) === serialized) return;
          store.put(old, keys.previous);
        }
        store.put(snapshot, keys.current);
      } catch (e) { error = e; tx.abort(); }
    };
  });
}
export const loadProject = (id=LEGACY_PROJECT) => perform<Project | undefined>('projects', 'readonly', s => s.get(projectKeys(id).current));

/** Crea un proyecto nuevo sin sobrescribir uno existente, en una sola transacción. */
export async function createStoredProject(id:string,project:Project):Promise<void> {
  if(id===LEGACY_PROJECT || !validProjectId(id))throw new Error('Identificador de proyecto inválido.');
  if(!projectValid(project))throw new Error('El proyecto no es válido y no se guardó.');
  const snapshot=structuredClone(project),key=projectKeys(id).current;
  await perform('projects','readwrite',store=>store.add(snapshot,key));
}
/** Elimina solo las versiones de un proyecto; los medios compartidos se conservan. */
export async function deleteStoredProject(id:string):Promise<void> {
  const keys=projectKeys(id),db=await openDB();
  return new Promise((resolve,reject)=>{
    let tx:IDBTransaction;try{tx=db.transaction('projects','readwrite');}catch(error){db.close();reject(error);return;}
    let error:unknown;tx.oncomplete=()=>{db.close();resolve();};
    tx.onabort=()=>{db.close();reject(error??tx.error??new Error('No se pudo eliminar el proyecto.'));};
    const store=tx.objectStore('projects'),current=store.get(keys.current);
    current.onerror=()=>{error=current.error;};
    current.onsuccess=()=>{try{
      if(current.result===undefined)throw new Error('El proyecto ya no existe.');
      store.delete(keys.current);store.delete(keys.previous);
      const cursor=store.openCursor(IDBKeyRange.bound(keys.recovery,`${keys.recovery}\uffff`));
      cursor.onerror=()=>{error=cursor.error;};
      cursor.onsuccess=()=>{try{const item=cursor.result;if(item){item.delete();item.continue();}}catch(e){error=e;tx.abort();}};
    }catch(e){error=e;tx.abort();}};
  });
}
export type ProjectSummary={id:string;name:string;width:number;height:number;fps:number;damaged:boolean};
/** Lista únicamente estados actuales. Nunca modifica ni elimina proyectos antiguos. */
export async function listStoredProjects():Promise<ProjectSummary[]> {
  const db=await openDB();
  return new Promise((resolve,reject)=>{
    let tx:IDBTransaction;try{tx=db.transaction('projects','readonly');}catch(error){db.close();reject(error);return;}
    const projects:ProjectSummary[]=[];let error:unknown;
    tx.oncomplete=()=>{db.close();resolve(projects.sort((a,b)=>a.name.localeCompare(b.name,'es')));};
    tx.onabort=()=>{db.close();reject(error??tx.error??new Error('No se pudieron leer los proyectos.'));};
    const request=tx.objectStore('projects').openCursor();
    request.onerror=()=>{error=request.error;};
    request.onsuccess=()=>{try{
      const cursor=request.result;if(!cursor)return;
      const key=cursor.key,match=typeof key==='string'?/^project:([0-9a-f-]+):current$/i.exec(key):null;
      const id=key===CURRENT?LEGACY_PROJECT:match?.[1];
      if(id && validProjectId(id)){
        const value:unknown=cursor.value;let valid=false;
        try{valid=projectValid(value);}catch{/* Un proyecto dañado no debe ocultar los demás. */}
        const project=value as Project;
        projects.push(valid?{id,name:project.name,width:project.width,height:project.height,fps:project.fps,damaged:false}:{id,name:'Proyecto guardado sin validar',width:0,height:0,fps:0,damaged:true});
      }
      cursor.continue();
    }catch(e){error=e;tx.abort();}};
  });
}

/** Recupera la última versión previa válida, preservando el estado actual en una clave nueva. */
export async function recoverPreviousProject(id=LEGACY_PROJECT): Promise<void> {
  const keys=projectKeys(id);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction('projects', 'readwrite'); } catch (error) { db.close(); reject(error); return; }
    let error: unknown;
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = () => { db.close(); reject(error ?? tx.error ?? new Error('No se pudo recuperar la versión anterior.')); };
    const store = tx.objectStore('projects');
    const previous = store.get(keys.previous);
    previous.onerror = () => { error = previous.error; };
    previous.onsuccess = () => {
      try {
        const saved: unknown = previous.result;
        if (!projectValid(saved)) throw new Error('No hay una versión anterior válida para recuperar.');
        const current = store.get(keys.current);
        current.onerror = () => { error = current.error; };
        current.onsuccess = () => {
          try {
            if (current.result !== undefined) store.add(current.result, `${keys.recovery}${crypto.randomUUID()}`);
            store.put(saved, keys.current);
          } catch (e) { error = e; tx.abort(); }
        };
      } catch (e) { error = e; tx.abort(); }
    };
  });
}

async function assetDirectory(create: boolean) { const root=await navigator.storage.getDirectory();return root.getDirectoryHandle('assets',{create}); }
// Alternativa acotada para implementaciones de IndexedDB que no pueden clonar Blob.
// Toda la representación se añade en una sola transacción: nunca se expone a medias.
const BINARY_ASSET_LIMIT = 64 * 1024 * 1024;
const BINARY_CHUNK_SIZE = 1024 * 1024;
type BinaryAsset = { format: 'rewind-binary-asset-v1'; type: string; size: number; chunks: ArrayBuffer[] };
async function toBinaryAsset(file: Blob): Promise<BinaryAsset> {
  if (file.size > BINARY_ASSET_LIMIT) throw new Error('Este navegador no admite guardar archivos Blob y la alternativa está limitada a 64 MiB por archivo.');
  const chunks: ArrayBuffer[] = [];
  for (let at = 0; at < file.size; at += BINARY_CHUNK_SIZE) chunks.push(await file.slice(at, at + BINARY_CHUNK_SIZE).arrayBuffer());
  return { format: 'rewind-binary-asset-v1', type: file.type, size: file.size, chunks };
}
function restoreBinaryAsset(value: unknown): Blob | undefined {
  if (value === undefined) return undefined;
  if (value instanceof Blob) return value;
  if (!value || typeof value !== 'object') throw new Error('El medio local guardado no es válido.');
  const data = value as Partial<BinaryAsset>;
  if (data.format !== 'rewind-binary-asset-v1' || typeof data.type !== 'string' ||
      !Number.isSafeInteger(data.size) || data.size! < 0 || data.size! > BINARY_ASSET_LIMIT || !Array.isArray(data.chunks) ||
      data.chunks.length !== Math.ceil(data.size! / BINARY_CHUNK_SIZE)) {
    throw new Error('El medio local guardado no es válido.');
  }
  // some/every omiten huecos en arrays dispersos, que IndexedDB puede conservar.
  // Comprobar cada índice evita reconstruir silenciosamente un medio truncado.
  for (let index = 0; index < data.chunks.length; index++) {
    const chunk = data.chunks[index];
    if (!(chunk instanceof ArrayBuffer) || chunk.byteLength !== Math.min(BINARY_CHUNK_SIZE, data.size! - index * BINARY_CHUNK_SIZE)) {
      throw new Error('El medio local guardado no es válido.');
    }
  }
  return new Blob(data.chunks, { type: data.type });
}
function blobCloneUnsupported(error: unknown): boolean {
  return error instanceof Error && error.message === 'Error preparing Blob/File data to be stored in object store';
}

// Serializa la comprobación y la creación dentro de esta pestaña. El bloqueo del editor
// coordina las pestañas cuando Web Locks está disponible.
const pendingAssets=new Map<string,Promise<void>>();
export async function saveAsset(id:string, file:Blob):Promise<void> {
  const previous=pendingAssets.get(id)??Promise.resolve();
  const write=previous.catch(()=>{}).then(async()=>{
    if(await loadAsset(id))throw new Error('No se pudo asignar un identificador seguro al archivo: ya existe.');
    if(typeof navigator.storage?.getDirectory==='function'){
      const dir=await assetDirectory(true);
      const handle=await dir.getFileHandle(id,{create:true});
      try {
        const stream=await handle.createWritable();
        try{await file.stream().pipeTo(stream);}catch(error){await stream.abort().catch(()=>{});throw error;}
      }catch(error){await dir.removeEntry(id).catch(()=>{});throw error;}
      return;
    }
    try {
      await perform('assets','readwrite',s=>s.add(file,id));
    } catch (error) {
      // No repetir errores de cuota, colisión o transacciones fallidas por otra causa.
      if (!blobCloneUnsupported(error)) throw error;
      const binary = await toBinaryAsset(file);
      await perform('assets','readwrite',s=>s.add(binary,id));
    }
  });
  pendingAssets.set(id,write);
  try{await write;}finally{if(pendingAssets.get(id)===write)pendingAssets.delete(id);}
}
export async function loadAsset(id:string):Promise<Blob|undefined>{if(typeof navigator.storage?.getDirectory==='function'){try{const dir=await assetDirectory(false);return await (await dir.getFileHandle(id)).getFile();}catch(error){if(!(error instanceof DOMException && error.name==='NotFoundError'))throw error;}}return restoreBinaryAsset(await perform<unknown>('assets','readonly',s=>s.get(id)));}
/** Limpia identificadores nuevos cuando falla una operación asíncrona. */
export async function deleteAsset(id:string):Promise<void>{
  if(typeof navigator.storage?.getDirectory==='function'){
    try {const dir=await assetDirectory(false);await dir.removeEntry(id);}catch(error){if(!(error instanceof DOMException && error.name==='NotFoundError'))throw error;}
  }
  await perform('assets','readwrite',s=>s.delete(id));
}
export function storageMessage(error:unknown):string {
  return error instanceof DOMException && error.name==='QuotaExceededError' ? 'No hay espacio suficiente en el almacenamiento local.' : error instanceof Error ? error.message : 'No se pudo acceder al almacenamiento local.';
}
