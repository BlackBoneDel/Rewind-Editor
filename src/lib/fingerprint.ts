import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex } from '@noble/hashes/utils';

/** Hash incremental: no acumula el medio completo en memoria. Detecta cambios, no autentica la procedencia. */
export async function fingerprint(blob: Blob): Promise<string> {
  const hash=sha256.create();
  const reader=blob.stream().getReader();
  try {
    while(true){const {done,value}=await reader.read();if(done)break;hash.update(value);}
    return bytesToHex(hash.digest());
  } finally {reader.releaseLock();}
}
