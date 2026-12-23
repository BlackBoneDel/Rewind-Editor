import { projectValid, type Project } from '../core/project';
import { fingerprint } from './fingerprint';

// Formato binario sencillo y sin compresión: firma + longitud LE + JSON + medios consecutivos.
const MAGIC = new TextEncoder().encode('REWIND1\n');
const MAX_HEADER = 4 * 1024 * 1024;
export const MAX_BACKUP_BYTES = 256 * 1024 * 1024;
type Entry = { id: string; size: number; sha256: string };
type Header = { version: 1; project: Project; entries: Entry[] };
const digest = fingerprint;
const failure = (reason:string) => new Error(`Copia de seguridad: ${reason}`);

/** Todos los medios deben estar disponibles. Calcula integridad antes de ofrecer la descarga. */
export async function createBackup(project:Project, files:Map<string,Blob>):Promise<Blob> {
  if(!projectValid(project))throw failure('el proyecto no es válido.');
  // El hashing cede el control: congelar proyecto y referencias antes de la primera espera.
  const snapshot=structuredClone(project), sources=new Map(files);
  const entries:Entry[]=[], media:Blob[]=[];let total=0;
  for(const asset of snapshot.assets){
    const file=sources.get(asset.id);if(asset.unlinked || !file)throw failure(`falta el archivo ${asset.name}; vuelve a vincularlo.`);
    total+=file.size;if(total>MAX_BACKUP_BYTES)throw failure('el tamaño supera el límite de 256 MiB.');
    const sha256=await digest(file);
    if(asset.sha256!==undefined && asset.sha256!==sha256)throw failure(`la huella de ${asset.name} no coincide; vuelve a vincular el archivo correcto.`);
    media.push(file);entries.push({id:asset.id,size:file.size,sha256});
  }
  const header=new TextEncoder().encode(JSON.stringify({version:1,project:snapshot,entries} satisfies Header));
  if(header.byteLength>MAX_HEADER || MAGIC.length+4+header.byteLength+total>MAX_BACKUP_BYTES)throw failure('el tamaño supera el límite de 256 MiB.');
  const length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,header.byteLength,true);
  return new Blob([MAGIC,length,header,...media],{type:'application/octet-stream'});
}

/** Valida límites, estructura y huellas de todos los medios antes de devolver datos. */
export async function readBackup(blob:Blob):Promise<{project:Project;files:Map<string,Blob>;hashes:Map<string,string>}> {
  if(blob.size<MAGIC.length+4 || blob.size>MAX_BACKUP_BYTES)throw failure('archivo truncado o demasiado grande.');
  const prefix=new Uint8Array(await blob.slice(0,MAGIC.length+4).arrayBuffer());
  if(!MAGIC.every((v,i)=>prefix[i]===v))throw failure('formato no reconocido.');
  const size=new DataView(prefix.buffer).getUint32(MAGIC.length,true);
  if(size===0 || size>MAX_HEADER || size>blob.size-prefix.length)throw failure('cabecera inválida.');
  let header:unknown;
  try{header=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await blob.slice(prefix.length,prefix.length+size).arrayBuffer()));}catch{throw failure('cabecera inválida.');}
  if(!header || typeof header!=='object')throw failure('cabecera inválida.');
  const h=header as Header;
  if(h.version!==1 || !projectValid(h.project) || !Array.isArray(h.entries) || h.entries.length!==h.project.assets.length)throw failure('manifiesto inválido.');
  // projectValid ya garantiza IDs únicos; indexar evita buscar en todos los recursos por entrada.
  const assetsById=new Map(h.project.assets.map(asset=>[asset.id,asset]));
  const files=new Map<string,Blob>(),hashes=new Map<string,string>();let pos=prefix.length+size;
  for(const entry of h.entries){
    if(!entry || typeof entry.id!=='string' || files.has(entry.id) || !assetsById.has(entry.id) || !Number.isSafeInteger(entry.size) || entry.size<0 || !/^[0-9a-f]{64}$/.test(entry.sha256) || entry.size>blob.size-pos)throw failure('índice de medios inválido.');
    const asset=assetsById.get(entry.id)!;
    if(asset.unlinked || (asset.sha256!==undefined && asset.sha256!==entry.sha256))throw failure(`la referencia de ${asset.name} no coincide con el archivo de la copia.`);
    const file=blob.slice(pos,pos+entry.size,asset.mime);pos+=entry.size;
    if(await digest(file)!==entry.sha256)throw failure(`el archivo ${asset.name} está dañado.`);
    files.set(entry.id,file);hashes.set(entry.id,entry.sha256);
  }
  if(pos!==blob.size)throw failure('hay datos adicionales inesperados.');
  return {project:h.project,files,hashes};
}

/** Nuevos IDs evitan sobrescribir archivos del proyecto actual al restaurar. */
export function rekeyBackup(project:Project, files:Map<string,Blob>, makeId:()=>string, reservedIds:ReadonlySet<string>=new Set()):{project:Project;files:Map<string,Blob>} {
  const ids=new Map<string,string>(), result=new Map<string,Blob>(), reserved=new Set([...reservedIds,...project.assets.map(a=>a.id)]);
  for(const asset of project.assets){const blob=files.get(asset.id);if(!blob)throw failure(`falta ${asset.name}.`);const id=makeId();if(typeof id!=='string'||!id||reserved.has(id)||result.has(id))throw failure('identificador duplicado o inválido.');ids.set(asset.id,id);result.set(id,blob);}
  return {project:{...project,assets:project.assets.map(a=>({...a,id:ids.get(a.id)!,demo:false})),clips:project.clips.map(c=>c.assetId!==undefined && ids.has(c.assetId)?{...c,assetId:ids.get(c.assetId)!}:c)},files:result};
}
