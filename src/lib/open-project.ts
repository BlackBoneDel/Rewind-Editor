import { type Asset, type Project } from '../core/project';
import { cachedAssetFile, type CachedAssetMetadata } from './asset-cache';
import { fingerprint } from './fingerprint';

/** Identifica medios por contenido antes de reutilizarlos. Los JSON antiguos se abren sin vincular. */
export async function prepareOpenProject(
  project:Project, files:ReadonlyMap<string,Blob>, metadata:ReadonlyMap<string,CachedAssetMetadata>,
  load:(id:string)=>Promise<Blob|undefined>, demo:()=>Promise<Blob>, makeId:()=>string,
):Promise<{project:Project;files:Map<string,Blob>;unlinked:number}> {
  const reserved=new Set([...project.assets.map(a=>a.id),...files.keys()]);
  const replacements=new Map<string,string>(), loaded=new Map<string,Blob>(), assets:Asset[]=[];
  let unlinked=0;
  for(const asset of project.assets){
    const cached=cachedAssetFile(asset,files,metadata);
    let blob:Blob|undefined;
    if(asset.demo && !asset.unlinked) blob=cached ?? await demo();
    else if(!asset.unlinked && asset.sha256){
      const candidate=cached ?? await load(asset.id);
      if(candidate){
        if(!(candidate instanceof Blob))throw new Error('Un medio guardado no es válido.');
        if(await fingerprint(candidate)===asset.sha256)blob=candidate;
      }
    }
    if(blob){assets.push(asset);loaded.set(asset.id,blob);continue;}
    // Un ID nuevo evita que la URL de un proyecto anterior se muestre en el historial.
    const id=makeId();
    if(!id || reserved.has(id) || await load(id))throw new Error('No se pudo asignar un identificador seguro al medio sin vincular.');
    reserved.add(id);replacements.set(asset.id,id);assets.push({...asset,id,unlinked:true});unlinked++;
  }
  return {project:{...project,assets,clips:project.clips.map(c=>c.assetId!==undefined && replacements.has(c.assetId)?{...c,assetId:replacements.get(c.assetId)!}:c)},files:loaded,unlinked};
}
