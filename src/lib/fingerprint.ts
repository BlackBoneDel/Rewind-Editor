import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';
import { withDeadline } from './deadline';

/** Hash incremental: no acumula el medio completo en memoria. Detecta cambios, no autentica la procedencia. */
export async function fingerprint(blob: Blob): Promise<string> {
  const hash=sha256.create();
  const reader=blob.stream().getReader();
  let complete=false;
  try {
    while(true){const {done,value}=await withDeadline(()=>reader.read(),undefined,30_000,'La lectura del archivo');if(done)break;hash.update(value);}
    complete=true;return bytesToHex(hash.digest());
  } finally {
    if(!complete){try{void reader.cancel().catch(()=>{});}catch{/* limpieza de mejor esfuerzo */}}
    try{reader.releaseLock();}catch{/* una lectura nativa pendiente puede no liberar el bloqueo */}
  }
}
