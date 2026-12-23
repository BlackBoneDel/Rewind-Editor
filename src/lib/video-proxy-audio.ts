/** Comprobación conservadora de metadatos, no una auditoría de las muestras decodificadas. */
export class ProxyAudioPacketGuard {
 private end:number|undefined;
 private count=0;
 add(packet:{timestamp:number;duration:number}){
  const {timestamp,duration}=packet;
  if(++this.count>20_000||!Number.isFinite(timestamp)||!Number.isFinite(duration)||duration<=0||duration>.2||!Number.isFinite(timestamp+duration)||(this.end!==undefined&&Math.abs(timestamp-this.end)>.03))throw new Error('El vídeo contiene audio discontinuo o paquetes de duración no admitida.');
  this.end=timestamp+duration;
 }
 finish(){if(!this.count)throw new Error('El vídeo no contiene paquetes de audio legibles.');}
}
