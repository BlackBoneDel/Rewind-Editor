import type { Asset, Project } from './project';

/** Devuelve un proyecto nuevo sin modificar los archivos originales; rechaza referencias incompatibles. */
export function relinkAsset(project:Project, previousId:string, replacement:Asset):Project {
  const asset=project.assets.find(a=>a.id===previousId);
  if(!asset || replacement.kind!==asset.kind)throw new Error('Selecciona un archivo del mismo tipo.');
  if(!replacement.id || project.assets.some(a=>a.id===replacement.id))throw new Error('No se pudo asignar un identificador seguro al archivo.');
  const required=project.clips.reduce((end,c)=>c.assetId===previousId?Math.max(end,c.offset+c.duration):end,0);
  if(replacement.kind!=='image' && replacement.duration+0.05<required)throw new Error('El archivo es demasiado corto para los clips existentes.');
  const updated={...asset,...replacement,name:asset.name,demo:false,unlinked:false};
  return {...project,assets:project.assets.map(a=>a.id===previousId?updated:a),clips:project.clips.map(c=>c.assetId===previousId?{...c,assetId:replacement.id}:c)};
}
