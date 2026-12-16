import { withDeadline } from './deadline';

type VideoCodec = 'vp9'|'vp8';
const CODEC_TIMEOUT_MS=15_000;
/** No intenta el siguiente códec si la consulta anterior quedó bloqueada: informa del fallo. */
export async function chooseVideoCodec(probe:(codec:VideoCodec)=>Promise<boolean>, signal:AbortSignal, timeout=CODEC_TIMEOUT_MS):Promise<VideoCodec|null>{
  for(const codec of ['vp9','vp8'] as const){
    if(await withDeadline(()=>probe(codec),signal,timeout,`La consulta de ${codec.toUpperCase()}`))return codec;
  }
  return null;
}
/** No es necesario consultar Opus para una exportación silenciosa. */
export async function checkAudioCodec(probe:()=>Promise<boolean>, signal:AbortSignal, timeout=CODEC_TIMEOUT_MS):Promise<boolean>{
  return withDeadline(probe,signal,timeout,'La consulta de Opus');
}
