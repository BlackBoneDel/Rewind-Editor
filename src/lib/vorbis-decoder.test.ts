import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { ALL_FORMATS, AudioSampleSink, BlobSource, EncodedPacket, EncodedPacketSink, Input, type AudioSample } from 'mediabunny';
import { PacketVorbisDecoder, registerVorbisDecoder, vorbisHeaders } from './vorbis-decoder';

async function fixture(name = 'vp9-vorbis.webm') {
  const bytes = await readFile(`tests/fixtures/${name}`);
  const input = new Input({ source:new BlobSource(new Blob([Uint8Array.from(bytes)])), formats:ALL_FORMATS });
  const track = (await input.getPrimaryAudioTrack())!;
  const config = (await track.getDecoderConfig())!;
  return { input, track, config };
}
async function packets() {
  const data = await fixture();
  const iter = new EncodedPacketSink(data.track).packets();
  const list:EncodedPacket[] = [];
  for (let i=0;i<4;i++) { const next = await iter.next(); if (next.done) throw new Error('Falta paquete'); list.push(next.value); }
  await iter.return();
  return { ...data, list };
}
function custom(config: AudioDecoderConfig, samples: AudioSample[]) {
  const decoder = new PacketVorbisDecoder();
  Object.assign(decoder, { config, codec:'vorbis', onSample:(sample:AudioSample) => samples.push(sample), onError:() => undefined });
  return decoder;
}
function rms(data: Float32Array, from: number, to: number, rate = 44100) {
  let sum=0, count=0;
  for (let i=Math.floor(from*rate);i<Math.floor(to*rate);i++) { sum += data[i] * data[i]; count++; }
  return Math.sqrt(sum/count);
}
async function decodeRange(name:string, start:number, end:number) {
  registerVorbisDecoder();
  const {input,track} = await fixture(name);
  try {
    const data = new Float32Array(Math.ceil((end+.1)*44100));
    for await (const sample of new AudioSampleSink(track).samples(start,end)) {
      try {
        const channel = new Float32Array(sample.numberOfFrames);
        sample.copyTo(channel, { planeIndex:0, format:'f32-planar' });
        const position = Math.round(sample.timestamp * sample.sampleRate);
        if (position >= 0 && position + channel.length <= data.length) data.set(channel,position);
      } finally { sample.close(); }
    }
    return data;
  } finally { input.dispose(); }
}

describe('cabeceras Vorbis', () => {
  it('lee las cabeceras Xiph del medio sintético', async () => {
    const {input,config} = await fixture(); try {
      const {id,setup} = vorbisHeaders(config.description!,config.sampleRate,config.numberOfChannels);
      expect(id.length).toBe(30); expect(setup.length).toBeGreaterThan(7); expect(setup[0]).toBe(5);
    } finally { input.dispose(); }
  });
  it.each([
    ['vacía', new Uint8Array()], ['sin lacing',new Uint8Array([1])], ['lacing truncado',new Uint8Array([2,255])],
    ['sin cabeceras',new Uint8Array([2,30,7])], ['longitud excesiva',new Uint8Array([2,...Array(515).fill(255),0,0])],
  ])('rechaza descripción %s', (_name, bytes) => { expect(() => vorbisHeaders(bytes,44100,1)).toThrow('cabeceras Vorbis'); });
  it('rechaza frecuencia y número de canales distintos de la cabecera', async () => {
    const {input,config}=await fixture();try {
      expect(() => vorbisHeaders(config.description!,48000,1)).toThrow('cabeceras Vorbis');
      expect(() => vorbisHeaders(config.description!,44100,2)).toThrow('cabeceras Vorbis');
    } finally { input.dispose(); }
  });
  it('rechaza la firma y los parámetros de bloque alterados', async () => {
    const {input,config}=await fixture();try {
      const original = new Uint8Array(config.description as ArrayBuffer);
      const wrongMagic = Uint8Array.from(original); wrongMagic[4] ^= 1;
      expect(() => vorbisHeaders(wrongMagic,44100,1)).toThrow();
      const wrongBlock = Uint8Array.from(original); wrongBlock[3+28] = 0;
      expect(() => vorbisHeaders(wrongBlock,44100,1)).toThrow();
    } finally { input.dispose(); }
  });
});

describe('decodificación Vorbis por paquetes', () => {
  it('produce el tono continuo con marcas de tiempo', async () => {
    const data = await decodeRange('vp9-vorbis.webm',0,1.5);
    expect(rms(data,.3,.5)).toBeGreaterThan(.07); expect(rms(data,.9,1.1)).toBeGreaterThan(.07);
  });
  it('conserva un hueco de un segundo sin desplazar el tono siguiente', async () => {
    const data = await decodeRange('vorbis-gap.webm',0,3.5);
    expect(rms(data,.3,.5)).toBeGreaterThan(.07); expect(rms(data,1.3,1.8)).toBeLessThan(.001); expect(rms(data,2.4,2.7)).toBeGreaterThan(.07);
  });
  it('conserva los dos canales de una pista estéreo', async () => {
    registerVorbisDecoder(); const {input,track}=await fixture('vorbis-stereo.webm');
    try {
      const left = new Float32Array(44100), right = new Float32Array(44100);
      for await (const sample of new AudioSampleSink(track).samples(0,1)) {
        try {
          expect(sample.numberOfChannels).toBe(2);
          const a=new Float32Array(sample.numberOfFrames),b=new Float32Array(sample.numberOfFrames),at=Math.round(sample.timestamp*sample.sampleRate);
          sample.copyTo(a,{planeIndex:0,format:'f32-planar'});sample.copyTo(b,{planeIndex:1,format:'f32-planar'});
          if(at>=0 && at+a.length<=left.length){left.set(a,at);right.set(b,at);}
        } finally {sample.close();}
      }
      const strength=(samples:Float32Array,hz:number)=>{let sin=0,cos=0;const from=8820,to=35280;for(let i=from;i<to;i++){const phase=2*Math.PI*hz*i/44100;sin+=samples[i]*Math.sin(phase);cos+=samples[i]*Math.cos(phase);}return 2*Math.hypot(sin,cos)/(to-from);};
      expect(strength(left,440)).toBeGreaterThan(.1);expect(strength(right,880)).toBeGreaterThan(.1);
      expect(strength(left,880)).toBeLessThan(.02);expect(strength(right,440)).toBeLessThan(.02);
    } finally {input.dispose();}
  });
  it('decodifica desde un recorte dentro de la pista', async () => {
    const data = await decodeRange('vorbis-gap.webm',2.2,3.4);
    expect(rms(data,2.4,2.7)).toBeGreaterThan(.07); expect(rms(data,3,3.2)).toBeGreaterThan(.07);
  });
  it('rechaza paquetes vacíos y mayores que el búfer WASM', async () => {
    const {input,config}=await fixture();const d=custom(config,[]);try {
      await d.init(); await expect(d.decode(new EncodedPacket(new Uint8Array(),'key',0,0))).rejects.toThrow('Paquete Vorbis');
      await expect(d.decode(new EncodedPacket(new Uint8Array(128*1024+1),'key',0,0))).rejects.toThrow('Paquete Vorbis');
    } finally { d.close(); input.dispose(); }
  });
  it('rechaza un hueco pequeño que el mezclador suavizaría incorrectamente', async () => {
    const {input,config,list}=await packets();const samples:AudioSample[]=[];const d=custom(config,samples);try {
      await d.init(); await d.decode(list[0]); await d.decode(list[1]);
      await expect(d.decode(list[2].clone({timestamp:list[2].timestamp+.01}))).rejects.toThrow('discontinuidad');
    } finally { samples.forEach(s=>s.close());d.close();input.dispose(); }
  });
  it('rechaza una superposición de marcas de tiempo', async () => {
    const {input,config,list}=await packets();const samples:AudioSample[]=[];const d=custom(config,samples);try {
      await d.init();await d.decode(list[0]);await d.decode(list[1]);
      await expect(d.decode(list[2].clone({timestamp:list[2].timestamp-.01}))).rejects.toThrow('discontinuidad');
    } finally { samples.forEach(s=>s.close());d.close();input.dispose(); }
  });
  it('admite un hueco mayor que un bloque conservando su marca', async () => {
    const {input,config,list}=await packets();const samples:AudioSample[]=[];const d=custom(config,samples);try {
      await d.init();await d.decode(list[0]);await d.decode(list[1]);await d.decode(list[2].clone({timestamp:1}));
      expect(samples.at(-1)?.timestamp).toBe(1);
    } finally { samples.forEach(s=>s.close());d.close();input.dispose(); }
  });
  it('reinicia el decodificador tras flush antes de reutilizarlo', async () => {
    const {input,config,list}=await packets();const samples:AudioSample[]=[];const d=custom(config,samples);try {
      await d.init();await d.decode(list[0]);await d.decode(list[1]);const first=new Float32Array(samples[0].numberOfFrames);samples[0].copyTo(first,{planeIndex:0,format:'f32-planar'});
      d.flush();await d.decode(list[0]);await d.decode(list[1]);const again=new Float32Array(samples.at(-1)!.numberOfFrames);samples.at(-1)!.copyTo(again,{planeIndex:0,format:'f32-planar'});
      expect(again).toEqual(first);
    } finally { samples.forEach(s=>s.close());d.close();input.dispose(); }
  });
  it('solo se anuncia para Vorbis mono o estéreo con descripción',()=>{
    const config:AudioDecoderConfig={codec:'vorbis',numberOfChannels:1,sampleRate:44100,description:new Uint8Array([1])};
    expect(PacketVorbisDecoder.supports('vorbis',config)).toBe(true);
    expect(PacketVorbisDecoder.supports('vorbis',{...config,numberOfChannels:2})).toBe(true);
    expect(PacketVorbisDecoder.supports('vorbis',{...config,numberOfChannels:6})).toBe(false);
    expect(PacketVorbisDecoder.supports('vorbis',{...config,description:undefined})).toBe(false);
    expect(PacketVorbisDecoder.supports('opus',config)).toBe(false);
  });
});
