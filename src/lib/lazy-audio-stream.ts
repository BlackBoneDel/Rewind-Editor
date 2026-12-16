/** Abre el decodificador solo cuando el bloque de mezcla alcanza el clip. */
export class LazyAudioStream<T> {
  private iterator: AsyncGenerator<T, void, unknown> | null = null;
  private finished = false;
  constructor(private readonly open: () => AsyncGenerator<T, void, unknown>) {}

  async next(): Promise<IteratorResult<T, void>> {
    if (this.finished) return { done: true, value: undefined };
    this.iterator ??= this.open();
    const result = await this.iterator.next();
    if (result.done) this.finished = true;
    return result;
  }

  /** Seguro tanto antes de abrir como después de finalizar; nunca vuelve a abrir. */
  async close(): Promise<void> {
    if (this.finished) return;
    this.finished = true;
    await this.iterator?.return();
  }
}
