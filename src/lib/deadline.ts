/** Limita operaciones de decodificación que un navegador puede dejar pendientes. */
export function withDeadline<T>(operation: () => Promise<T>, signal: AbortSignal | undefined, milliseconds: number, label: string): Promise<T> {
  if (signal?.aborted) return Promise.reject(new DOMException('Cancelado','AbortError'));
  return new Promise<T>((resolve,reject)=>{
    let settled=false;
    const finish=(callback:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);callback();};
    const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError')));
    const timer=setTimeout(()=>finish(()=>reject(new Error(`${label} tardó demasiado. Este navegador puede no admitir el formato.`))),milliseconds);
    signal?.addEventListener('abort',abort,{once:true});
    Promise.resolve().then(()=>{if(settled)throw new DOMException('Cancelado','AbortError');return operation();}).then(value=>finish(()=>resolve(value)),error=>finish(()=>reject(error)));
  });
}
