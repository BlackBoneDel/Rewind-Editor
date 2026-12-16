import { describe, expect, it, vi } from 'vitest';
import { LazyAudioStream } from './lazy-audio-stream';

describe('decodificadores de audio diferidos',()=>{
  it('no abre clips futuros ni abre al cerrar uno no utilizado',async()=>{
    const open=vi.fn(async function*(){yield 1;});
    const streams=Array.from({length:100},()=>new LazyAudioStream(open));
    expect(open).not.toHaveBeenCalled();
    expect(await streams[0].next()).toEqual({value:1,done:false});
    expect(open).toHaveBeenCalledTimes(1);
    await Promise.all(streams.map(stream=>stream.close()));
    expect(open).toHaveBeenCalledTimes(1);
    expect((await streams[1].next()).done).toBe(true);
  });
  it('reutiliza el mismo iterador y conserva el orden',async()=>{
    const open=vi.fn(async function*(){yield 10;yield 20;});
    const stream=new LazyAudioStream(open);
    expect((await stream.next()).value).toBe(10);
    expect((await stream.next()).value).toBe(20);
    expect((await stream.next()).done).toBe(true);
    expect((await stream.next()).done).toBe(true);
    await stream.close();expect(open).toHaveBeenCalledTimes(1);
  });
  it('cierra y libera el generador al terminar un clip, sin reabrirlo',async()=>{
    const cleanup=vi.fn();const open=vi.fn(async function*(){try{yield 1;yield 2;}finally{cleanup();}});
    const stream=new LazyAudioStream(open);await stream.next();await stream.close();await stream.close();
    expect(cleanup).toHaveBeenCalledTimes(1);expect((await stream.next()).done).toBe(true);expect(open).toHaveBeenCalledTimes(1);
  });
  it('propaga errores de apertura y de decodificación',async()=>{
    const badOpen=new LazyAudioStream<number>(()=>{throw Error('apertura');});
    await expect(badOpen.next()).rejects.toThrow('apertura');await badOpen.close();
    const badDecode=new LazyAudioStream(async function*(){yield 1;throw Error('decodificación');});
    await badDecode.next();await expect(badDecode.next()).rejects.toThrow('decodificación');await badDecode.close();
  });
  it('solo mantiene abiertos los clips de la ventana actual',async()=>{
    let openCount=0,peak=0;const make=()=>new LazyAudioStream(async function*(){openCount++;peak=Math.max(peak,openCount);try{yield 1;yield 2;}finally{openCount--;}});
    const streams=Array.from({length:100},make);
    for(const stream of streams){await stream.next();await stream.close();}
    expect(peak).toBe(1);expect(openCount).toBe(0);
  });
  it('cierra una lectura pendiente cuando esta se desbloquea, sin reabrirla',async()=>{
    let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});const cleanup=vi.fn();
    const stream=new LazyAudioStream(async function*(){try{await gate;yield 1;}finally{cleanup();}});
    const pending=stream.next();const closing=stream.close();expect((await stream.next()).done).toBe(true);
    release();expect((await pending).value).toBe(1);await closing;expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
