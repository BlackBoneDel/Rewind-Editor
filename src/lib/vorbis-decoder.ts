import { AudioSample, CustomAudioDecoder, registerDecoder, type AudioCodec, type EncodedPacket } from 'mediabunny';
import { OggVorbisDecoder } from '@wasm-audio-decoders/ogg-vorbis';

type DecoderPage = Parameters<OggVorbisDecoder['decodeOggPages']>[0][number];
const MAX_PACKET = 128 * 1024; // Tamaño del búfer de entrada del decodificador WASM fijado.
const MAGIC = [118,111,114,98,105,115];

/** Cabeceras Xiph laced tal como las entrega Mediabunny para Ogg y Matroska. */
export function vorbisHeaders(description: AllowSharedBufferSource, rate: number, channels: number): { id: Uint8Array; setup: Uint8Array } {
  const bytes = ArrayBuffer.isView(description)
    ? new Uint8Array(description.buffer, description.byteOffset, description.byteLength)
    : new Uint8Array(description);
  const invalid = () => new Error('Las cabeceras Vorbis no son válidas o son demasiado grandes.');
  if (bytes.length < 1 || bytes[0] !== 2) throw invalid();
  let pos = 1;
  const sizes: number[] = [];
  for (let i = 0; i < 2; i++) {
    let size = 0, part: number;
    do {
      if (pos >= bytes.length) throw invalid();
      part = bytes[pos++]; size += part;
      if (size > MAX_PACKET) throw invalid();
    } while (part === 255);
    sizes.push(size);
  }
  const [idSize, commentSize] = sizes;
  if (idSize !== 30 || commentSize < 7 || pos + idSize + commentSize >= bytes.length) throw invalid();
  const id = bytes.subarray(pos, pos + idSize), comment = bytes.subarray(pos + idSize, pos + idSize + commentSize), setup = bytes.subarray(pos + idSize + commentSize);
  const header = (data: Uint8Array, type: number) => data[0] === type && MAGIC.every((value, i) => data[i + 1] === value);
  if (!header(id, 1) || !header(comment, 3) || !header(setup, 5) || setup.length > MAX_PACKET) throw invalid();
  const view = new DataView(id.buffer, id.byteOffset, id.byteLength);
  const small = id[28] & 15, large = id[28] >> 4;
  if (view.getUint32(7, true) !== 0 || id[11] !== channels || view.getUint32(12, true) !== rate || small < 6 || large > 13 || small > large || (id[29] & 1) !== 1) throw invalid();
  return { id, setup };
}

/**
 * Adaptador por paquetes a la API pública decodeOggPages de la versión fijada.
 * El demuxer aporta los timestamps; no se concatena el audio de todo el archivo.
 */
export class PacketVorbisDecoder extends CustomAudioDecoder {
  private decoder: OggVorbisDecoder | null = null;
  private id: Uint8Array | null = null;
  private setup: Uint8Array | null = null;
  private pendingSetup = false;
  private needsReset = false;
  private end: number | null = null;

  static override supports(codec: AudioCodec, config: AudioDecoderConfig): boolean {
    // Los demás formatos y Vorbis multicanal conservan la ruta nativa existente.
    return codec === 'vorbis' && !!config.description && (config.numberOfChannels === 1 || config.numberOfChannels === 2);
  }

  async init(): Promise<void> {
    if (!this.config.description || this.config.numberOfChannels < 1 || this.config.numberOfChannels > 2) throw new Error('Este decodificador Vorbis admite uno o dos canales de audio.');
    const { id, setup } = vorbisHeaders(this.config.description, this.config.sampleRate, this.config.numberOfChannels);
    const decoder = new OggVorbisDecoder();
    await decoder.ready;
    this.decoder = decoder;
    this.id = id; this.setup = setup; this.pendingSetup = true;
    // decodeOggPages usa estos campos públicos de OggPage. Cada página sintética
    // lleva un único paquete para conservar la correspondencia con su timestamp.
    try { await decoder.decodeOggPages([{ data:id, codecFrames:[], isLastPage:false } as unknown as DecoderPage]); }
    catch (error) { this.close(); throw error; }
  }

  async decode(packet: EncodedPacket): Promise<void> {
    const decoder = this.decoder;
    if (!decoder || !packet.data.length || packet.data.length > MAX_PACKET) throw new Error('Paquete Vorbis no válido o demasiado grande.');
    if (this.needsReset) {
      await decoder.reset();
      await decoder.decodeOggPages([{ data:this.id!, codecFrames:[], isLastPage:false } as unknown as DecoderPage]);
      this.pendingSetup = true; this.needsReset = false;
    }
    const frame = { data:packet.data, header:this.pendingSetup ? { vorbisSetup:this.setup } : {} };
    const result = await decoder.decodeOggPages([{ data:new Uint8Array(), codecFrames:[frame], isLastPage:false } as unknown as DecoderPage]);
    this.pendingSetup = false;
    if (result.errors.length) throw new Error('No se pudo decodificar un paquete Vorbis.');
    const count = result.samplesDecoded;
    if (!count) return; // El primer paquete sirve de solapamiento y no produce muestras.
    if (count > 8192 || result.sampleRate !== this.config.sampleRate || result.channelData.length !== this.config.numberOfChannels || result.channelData.some(ch => ch.length !== count)) throw new Error('El decodificador Vorbis devolvió datos incompatibles.');
    const duration = count / result.sampleRate;
    if (this.end !== null) {
      const delta = packet.timestamp - this.end;
      // Mediabunny suaviza diferencias menores que un bloque. No ocultar huecos
      // reales que sean mayores que el redondeo habitual de WebM pero menores.
      if (delta < -.002 || (delta > .002 && delta < duration)) throw new Error('El audio Vorbis contiene una discontinuidad que no se puede sincronizar con seguridad.');
    }
    this.end = (this.end !== null && Math.abs(packet.timestamp - this.end) <= .002 ? this.end : packet.timestamp) + duration;
    const planar = new Float32Array(count * result.channelData.length);
    result.channelData.forEach((ch, i) => planar.set(ch, i * count));
    this.onSample(new AudioSample({ data:planar, format:'f32-planar', numberOfChannels:result.channelData.length, sampleRate:result.sampleRate, timestamp:packet.timestamp }));
  }

  flush(): void { this.end = null; this.needsReset = true; }
  close(): void { this.decoder?.free(); this.decoder = null; this.id = null; this.setup = null; this.end = null; this.needsReset = false; }
}

let registered = false;
export function registerVorbisDecoder(): void {
  if (!registered) { registerDecoder(PacketVorbisDecoder); registered = true; }
}
