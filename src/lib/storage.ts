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
      data.chunks.length !== Math.ceil(data.size! / BINARY_CHUNK_SIZE) ||
      data.chunks.some((chunk, index) => !(chunk instanceof ArrayBuffer) || chunk.byteLength !== Math.min(BINARY_CHUNK_SIZE, data.size! - index * BINARY_CHUNK_SIZE))) {
    throw new Error('El medio local guardado no es válido.');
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
