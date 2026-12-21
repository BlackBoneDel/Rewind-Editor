import {describe,expect,it,vi} from 'vitest';
import {PreparedAudioCache,type PreparedAudio} from './prepared-audio';
import {WAVEFORM_BINS,type Waveform} from './waveform';
const mp3=()=>new Blob(['mp3'],{type:'audio/mpeg'}),wav=()=>new Blob(['wav'],{type:'audio/wav'});
const asset=(b:Blob,mime='audio/mpeg')=>({kind:'audio' as const,mime,duration:2,size:b.size});
const waveform:Waveform={duration:2,peaks:new Uint8Array(WAVEFORM_BINS)};
const audio:PreparedAudio={bytes:12,blocks:[{timestamp:0,duration:2,buffer:{} as AudioBuffer}],waveform};
describe('caché de forma de onda MP3',()=>{
 it('almacena solo picos y nunca entrega MP3 preparado al exportador',async()=>{const b=mp3(),load=vi.fn(async()=>waveform),cache=new PreparedAudioCache(async()=>audio,load);expect(await cache.analyzeWaveform(asset(b),b)).toBe('ready');expect(cache.has(b)).toBe(true);expect(cache.hasWaveformOnly(b)).toBe(true);expect(cache.hasPrepared(b)).toBe(false);expect(cache.waveform(b)).toBe(waveform);expect(cache.snapshot().has(b)).toBe(false);expect(cache.size).toBe(1);expect(cache.waveformOnlyCount).toBe(1);expect(await cache.analyzeWaveform(asset(b),b)).toBe('ready');expect(load).toHaveBeenCalledTimes(1);cache.forget(b);expect(cache.size).toBe(0);});
 it('comparte límite LRU y no confunde las rutas PCM y MP3',async()=>{const a=wav(),b=mp3(),c=mp3(),d=mp3(),cache=new PreparedAudioCache(async()=>audio,async()=>waveform);await cache.prepare(asset(a,'audio/wav'),a);await cache.analyzeWaveform(asset(b),b);await cache.analyzeWaveform(asset(c),c);expect(cache.size).toBe(3);expect(cache.snapshot().get(a)).toBe(audio);expect(cache.hasPrepared(a)).toBe(true);expect(cache.hasWaveformOnly(a)).toBe(false);expect(cache.waveform(a)).toBe(waveform);await cache.analyzeWaveform(asset(d),d);expect(cache.has(a)).toBe(false);expect(cache.snapshot().size).toBe(0);expect(cache.waveformOnlyCount).toBe(3);cache.clear();expect(cache.size).toBe(0);});
 it('rechaza suplantar el tipo de un Blob ya almacenado',async()=>{const b=wav(),cache=new PreparedAudioCache(async()=>audio,async()=>waveform);await cache.prepare(asset(b,'audio/wav'),b);expect(await cache.analyzeWaveform(asset(b),b)).toBe('skipped');expect(cache.snapshot().has(b)).toBe(true);});
 it('mantiene entradas válidas ante picos inválidos o error del decodificador',async()=>{const a=wav(),b=mp3();for(const output of [null,{duration:Infinity,peaks:new Uint8Array(WAVEFORM_BINS)},{duration:2,peaks:new Uint8Array(100)},{duration:2,peaks:[] as unknown as Uint8Array}]){const cache=new PreparedAudioCache(async()=>audio,async()=>output);await cache.prepare(asset(a,'audio/wav'),a);expect(await cache.analyzeWaveform(asset(b),b)).toBe('failed');expect(cache.has(a)).toBe(true);expect(cache.has(b)).toBe(false);}});
 it('no permite iniciar un segundo decodificador aunque MP3 ignore el aborto',async()=>{const a=mp3(),b=wav();let release!:(result:Waveform)=>void,started!:()=>void;const ready=new Promise<void>(r=>{started=r;}),load=vi.fn(async()=>audio);const cache=new PreparedAudioCache(load,()=>new Promise(r=>{release=r;started();}));const pending=cache.analyzeWaveform(asset(a),a);await ready;cache.cancel();expect(await pending).toBe('cancelled');expect(await cache.prepare(asset(b,'audio/wav'),b)).toBe('failed');expect(load).not.toHaveBeenCalled();release(waveform);await Promise.resolve();await Promise.resolve();expect(await cache.prepare(asset(b,'audio/wav'),b)).toBe('ready');});
});

describe('elegibilidad de ondas por bloques',()=>{
 it('acepta formatos habituales y WAV con preparación opcional',async()=>{const {eligibleForVisualWaveform,MAX_WAVEFORM_BYTES,MAX_WAVEFORM_SECONDS}=await import('./prepared-audio');const b=mp3();for(const mime of ['audio/mpeg','audio/flac','audio/aac','audio/ogg','audio/opus','audio/mp4','audio/webm','video/mp4','video/webm'])expect(eligibleForVisualWaveform(asset(b,mime),b),mime).toBe(true);expect(eligibleForVisualWaveform(asset(b,'audio/wav'),b)).toBe(true);expect(eligibleForVisualWaveform({...asset(b,'audio/wav'),duration:11},b)).toBe(true);for(const invalid of [{...asset(b),duration:MAX_WAVEFORM_SECONDS+.1},{...asset(b),size:0},{...asset(b),kind:'video' as const},{...asset(b),mime:'image/png'},{...asset(b),duration:NaN}])expect(eligibleForVisualWaveform(invalid,b)).toBe(false);expect(eligibleForVisualWaveform({...asset(b),size:MAX_WAVEFORM_BYTES+1},{size:MAX_WAVEFORM_BYTES+1} as Blob)).toBe(false);});
});


it('admite análisis temporal de vídeos con contenedores compatibles, no de imágenes',async()=>{
 const {eligibleForVisualWaveform}=await import('./prepared-audio');
 const b=mp3(),base=asset(b);
 for(const mime of ['video/webm','video/mp4','video/ogg','video/quicktime'])expect(eligibleForVisualWaveform({...base,kind:'video',mime},b)).toBe(true);
 for(const a of [{...base,kind:'video' as const,mime:'audio/mpeg'},{...base,kind:'image' as const,mime:'video/webm'},{...base,kind:'video' as const,mime:'video/unsupported'},{...base,kind:'video' as const,mime:'video/mp4',duration:121}])expect(eligibleForVisualWaveform(a,b)).toBe(false);
 const wave={duration:1,peaks:new Uint8Array(WAVEFORM_BINS)},loader=vi.fn(async()=>wave),cache=new PreparedAudioCache(undefined,loader),video={...base,kind:'video' as const,mime:'video/webm'};
 expect(await cache.analyzeWaveform(video,b)).toBe('ready');expect(cache.waveform(b)).toBe(wave);expect(await cache.prepare(video,b)).toBe('skipped');cache.forget(b);expect(cache.waveform(b)).toBeUndefined();
});
