import { projectValid, type Project } from '../core/project';

const DB = 'rewind-editor';
const CURRENT = 'current';
const PREVIOUS = 'previous';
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
export async function saveProject(project: Project): Promise<void> {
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
    const request = store.get(CURRENT);
    request.onerror = () => { error = request.error; };
    request.onsuccess = () => {
      try {
        const old: unknown = request.result;
        if (old !== undefined) {
          if (!projectValid(old)) throw new Error('El proyecto guardado cambió y no es válido; no se sobrescribirá.');
          if (JSON.stringify(old) === serialized) return;
          store.put(old, PREVIOUS);
        }
        store.put(snapshot, CURRENT);
      } catch (e) { error = e; tx.abort(); }
    };
  });
}
export const loadProject = () => perform<Project | undefined>('projects', 'readonly', s => s.get(CURRENT));

/** Recupera la última versión previa válida, preservando el estado actual en una clave nueva. */
export async function recoverPreviousProject(): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    let tx: IDBTransaction;
    try { tx = db.transaction('projects', 'readwrite'); } catch (error) { db.close(); reject(error); return; }
    let error: unknown;
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onabort = () => { db.close(); reject(error ?? tx.error ?? new Error('No se pudo recuperar la versión anterior.')); };
    const store = tx.objectStore('projects');
    const previous = store.get(PREVIOUS);
    previous.onerror = () => { error = previous.error; };
    previous.onsuccess = () => {
      try {
        const saved: unknown = previous.result;
        if (!projectValid(saved)) throw new Error('No hay una versión anterior válida para recuperar.');
        const current = store.get(CURRENT);
        current.onerror = () => { error = current.error; };
        current.onsuccess = () => {
          try {
            if (current.result !== undefined) store.add(current.result, `recovery-${crypto.randomUUID()}`);
            store.put(saved, CURRENT);
          } catch (e) { error = e; tx.abort(); }
        };
      } catch (e) { error = e; tx.abort(); }
    };
  });
}

async function assetDirectory(create: boolean) { const root=await navigator.storage.getDirectory();return root.getDirectoryHandle('assets',{create}); }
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
    await perform('assets','readwrite',s=>s.add(file,id));
  });
  pendingAssets.set(id,write);
  try{await write;}finally{if(pendingAssets.get(id)===write)pendingAssets.delete(id);}
}
export async function loadAsset(id:string):Promise<Blob|undefined>{if(typeof navigator.storage?.getDirectory==='function'){try{const dir=await assetDirectory(false);return await (await dir.getFileHandle(id)).getFile();}catch(error){if(!(error instanceof DOMException && error.name==='NotFoundError'))throw error;}}return perform<Blob|undefined>('assets','readonly',s=>s.get(id));}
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
