import type { Asset } from '../core/project';
import { fingerprint } from './fingerprint';

/** Nunca asocia un medio local sin huella; los ejemplos son suministrados por la aplicación. */
export async function loadStartupAsset(asset:Asset, load:(id:string)=>Promise<Blob|undefined>, demo:()=>Promise<Blob>):Promise<Blob|undefined> {
  if(asset.unlinked)return undefined;
  if(asset.demo)return demo();
  if(!asset.sha256)return undefined;
  const blob=await load(asset.id);
  if(!(blob instanceof Blob))return undefined;
  return await fingerprint(blob)===asset.sha256?blob:undefined;
}
