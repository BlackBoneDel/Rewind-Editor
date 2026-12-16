/** Ejecuta tareas relacionadas y espera su limpieza antes de propagar el primer error. */
export async function runCooperatingJobs(
  parent: AbortSignal,
  jobs: readonly ((signal: AbortSignal) => Promise<void>)[],
): Promise<void> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (parent.aborted) abort();
  else parent.addEventListener('abort', abort, { once: true });
  let failed = false;
  let firstError: unknown;
  try {
    const tasks = jobs.map(job => Promise.resolve().then(() => job(controller.signal)).catch(error => {
      if (!failed) {
        failed = true;
        firstError = error;
        controller.abort();
      }
      throw error;
    }));
    await Promise.allSettled(tasks);
    if (failed) throw firstError;
    if (controller.signal.aborted) throw new DOMException('Cancelado', 'AbortError');
  } finally {
    parent.removeEventListener('abort', abort);
  }
}
