import { loadMediaMetadata } from './media-metadata';
import { fingerprint } from './fingerprint';
import { uid, type Asset, type MediaKind } from '../core/project';

export async function inspectFile(file: File): Promise<Asset> {
  const kind: MediaKind | null = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : file.type.startsWith('image/') ? 'image' : null;
  if (!kind) throw new Error(`Formato no reconocido: ${file.name}`);
  const id = uid();
  if (kind === 'image') {
    const bitmap = await createImageBitmap(file);
    try {
      return { id, name:file.name, kind, duration:8, mime:file.type, size:file.size, sha256:await fingerprint(file), width:bitmap.width, height:bitmap.height };
    } finally { bitmap.close(); }
  }
  const url = URL.createObjectURL(file);
  let el: HTMLMediaElement | undefined;
  try {
    el = document.createElement(kind);
    el.preload = 'metadata';
    await loadMediaMetadata(el, url, file.name);
    if (!Number.isFinite(el.duration) || el.duration <= 0) throw new Error(`No se pudo determinar la duración de ${file.name}`);
    const video = el as HTMLVideoElement;
    return { id, name:file.name, kind, duration:el.duration, mime:file.type, size:file.size, sha256:await fingerprint(file), width:kind==='video' ? video.videoWidth : undefined, height:kind==='video' ? video.videoHeight : undefined };
  } finally {
    try { if (el) { el.removeAttribute('src'); el.load(); } }
    finally { URL.revokeObjectURL(url); }
  }
}

export const sizeLabel = (bytes:number) => bytes ? (bytes >= 1048576 ? `${(bytes/1048576).toFixed(1)} MB` : `${Math.max(1,Math.round(bytes/1024))} KB`) : 'Ejemplo incluido';
