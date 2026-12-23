import { loadMediaMetadata } from './media-metadata';
import { decodeImage } from './decode-image';
import { fingerprint } from './fingerprint';
import { withDeadline } from './deadline';
import { uid, type Asset, type MediaKind } from '../core/project';

/** Completa MIME genéricos solo para extensiones conocidas; el navegador sigue validando el contenido. */
export function normalizeMediaFile(file:File):File {
  if(file.type && file.type!=='application/octet-stream' && file.type!=='application/ogg')return file;
  const types:Record<string,string>={mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm',ogv:'video/ogg',mp3:'audio/mpeg',wav:'audio/wav',wave:'audio/wav',m4a:'audio/mp4',m4b:'audio/mp4',aac:'audio/aac',ogg:'audio/ogg',oga:'audio/ogg',opus:'audio/ogg',weba:'audio/webm',flac:'audio/flac',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
  const ext=file.name.includes('.')?file.name.split('.').pop()!.toLowerCase():'';const type=types[ext];
  return type?new File([file],file.name,{type,lastModified:file.lastModified}):file;
}

export async function inspectFile(file: File): Promise<Asset> {
  let kind: MediaKind | null = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'audio' : file.type.startsWith('image/') ? 'image' : null;
  if (!kind) throw new Error(`Formato no reconocido: ${file.name}`);
  const id = uid();
  if (kind === 'image') {
    const bitmap = await decodeImage(file,new AbortController().signal);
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
    // MP4 y WebM pueden contener solo audio aunque el sistema los etiquete como vídeo.
    // Ante dimensiones ausentes, inspecciona las pistas reales: no convertir vídeo en audio por una etiqueta.
    if(kind==='video' && (!video.videoWidth || !video.videoHeight)) {
      const {ALL_FORMATS,BlobSource,Input}=await import('mediabunny');
      const input=new Input({source:new BlobSource(file),formats:ALL_FORMATS});
      try {
        const tracks=await withDeadline(async()=>({video:await input.getPrimaryVideoTrack(),audio:await input.getPrimaryAudioTrack()}),undefined,15000,`La lectura de pistas de ${file.name}`);
        if(!tracks.video && tracks.audio)kind='audio';
        else if(!tracks.video || !video.videoWidth || !video.videoHeight)throw new Error(`No se pudieron determinar las dimensiones de video de ${file.name}`);
      } finally {input.dispose();}
    }
    return { id, name:file.name, kind, duration:el.duration, mime:file.type, size:file.size, sha256:await fingerprint(file), width:kind==='video' ? video.videoWidth : undefined, height:kind==='video' ? video.videoHeight : undefined };
  } finally {
    try { if (el) { el.removeAttribute('src'); el.load(); } }
    finally { URL.revokeObjectURL(url); }
  }
}

export const sizeLabel = (bytes:number) => bytes ? (bytes >= 1048576 ? `${(bytes/1048576).toFixed(1)} MB` : `${Math.max(1,Math.round(bytes/1024))} KB`) : 'Ejemplo incluido';
