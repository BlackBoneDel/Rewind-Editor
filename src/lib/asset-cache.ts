import type { Asset, MediaKind } from '../core/project';

/** La misma clave no debe cambiar de tipo ni de origen durante una sesión con historial. */
export type CachedAssetMetadata = { kind: MediaKind; demo: boolean };
export function cachedAssetFile(asset: Asset, files: ReadonlyMap<string,Blob>, metadata: ReadonlyMap<string,CachedAssetMetadata>): Blob | undefined {
  const blob=files.get(asset.id);
  if(!blob)return undefined;
  const old=metadata.get(asset.id);
  if(!old || old.kind!==asset.kind || old.demo!==!!asset.demo)throw new Error(`El identificador de ${asset.name} ya corresponde a otro medio; el proyecto abierto no se reemplazó.`);
  return blob;
}
