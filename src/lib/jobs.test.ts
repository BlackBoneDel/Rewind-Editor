import { describe, expect, it, vi } from 'vitest';
import { runCooperatingJobs } from './jobs';

describe('coordinación de trabajos de exportación', () => {
  it('espera a todos los trabajos correctos', async () => {
    const calls: number[] = [];
    await runCooperatingJobs(new AbortController().signal, [async () => { calls.push(1); }, async () => { calls.push(2); }]);
    expect(calls).toEqual([1, 2]);
  });
  it('ante un fallo cancela el otro trabajo y espera su limpieza antes de rechazar', async () => {
    const error = new Error('error de video');
    let cleanup!: () => void;
    const cleaned = new Promise<void>(resolve => { cleanup = resolve; });
    let released = false, siblingAborted = false;
    const run = runCooperatingJobs(new AbortController().signal, [
      async () => { throw error; },
      async signal => { await new Promise<void>(resolve => signal.addEventListener('abort', () => { siblingAborted = true; resolve(); }, { once: true })); await cleaned; released = true; },
    ]);
    await vi.waitFor(() => expect(siblingAborted).toBe(true));
    expect(released).toBe(false);
    cleanup();
    await expect(run).rejects.toBe(error);
    expect(released).toBe(true);
  });
  it('propaga abortos externos incluso si los trabajos terminan sin rechazar', async () => {
    const parent = new AbortController();
    const run = runCooperatingJobs(parent.signal, [async signal => { await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true })); }]);
    await Promise.resolve(); parent.abort();
    await expect(run).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('propaga cancelaciones previas a los trabajos', async () => {
    const parent = new AbortController(); parent.abort();
    let observed = false;
    await expect(runCooperatingJobs(parent.signal, [async signal => { observed = signal.aborted; }])).rejects.toMatchObject({ name: 'AbortError' });
    expect(observed).toBe(true);
  });
  it('conserva el primer error aunque otro falle al cancelarse', async () => {
    const first = new Error('primero');
    await expect(runCooperatingJobs(new AbortController().signal, [
      async () => { throw first; },
      async signal => { await new Promise<void>(resolve => signal.addEventListener('abort', () => resolve(), { once: true })); throw new Error('segundo'); },
    ])).rejects.toBe(first);
  });
  it('retira el listener del padre al finalizar', async () => {
    const parent = new AbortController();
    const remove = vi.spyOn(parent.signal, 'removeEventListener');
    await runCooperatingJobs(parent.signal, [async () => {}]);
    expect(remove).toHaveBeenCalledWith('abort', expect.any(Function));
  });
});
