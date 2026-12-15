import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepareCodecSubsystem } from './codec-preflight';

afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
describe('inicialización acotada de códecs',()=>{
  it('continúa cuando AudioEncoder no existe',async()=>{vi.stubGlobal('AudioEncoder',undefined);await expect(prepareCodecSubsystem()).resolves.toBeUndefined();});
  it('consulta Opus y no requiere que esté disponible',async()=>{const probe=vi.fn().mockResolvedValue({supported:false});vi.stubGlobal('AudioEncoder',{isConfigSupported:probe});await prepareCodecSubsystem();expect(probe).toHaveBeenCalledWith({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});});
  it('no bloquea un vídeo silencioso si falla la consulta',async()=>{vi.stubGlobal('AudioEncoder',{isConfigSupported:vi.fn().mockRejectedValue(new Error('no disponible'))});await expect(prepareCodecSubsystem()).resolves.toBeUndefined();});
  it('no espera indefinidamente una consulta que no responde',async()=>{vi.useFakeTimers();vi.stubGlobal('AudioEncoder',{isConfigSupported:vi.fn().mockReturnValue(new Promise(()=>{}))});const pending=prepareCodecSubsystem(100);await vi.advanceTimersByTimeAsync(100);await expect(pending).resolves.toBeUndefined();});
  it('gestiona una excepción síncrona',async()=>{vi.stubGlobal('AudioEncoder',{isConfigSupported:()=>{throw new Error('fallo');}});await expect(prepareCodecSubsystem()).resolves.toBeUndefined();});
});
