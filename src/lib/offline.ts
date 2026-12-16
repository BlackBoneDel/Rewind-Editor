type OfflineStatus = 'preparing'|'ready'|'unavailable';

/** La instalación solo guarda la interfaz. No altera la base de datos ni los medios. */
export function registerOffline(onStatus:(status:OfflineStatus)=>void, environment:{enabled:boolean;secure:boolean;serviceWorker?:ServiceWorkerContainer;base:string}):()=>void {
  if(!environment.enabled)return ()=>{};
  if(!environment.secure||!environment.serviceWorker){onStatus('unavailable');return ()=>{};}
  let cancelled=false,finished=false;
  const listeners:Array<()=>void>=[];
  const cleanup=()=>{for(const remove of listeners.splice(0))remove();};
  const report=(status:OfflineStatus)=>onStatus(status);
  report('preparing');
  const timeout=setTimeout(()=>{if(!finished){finished=true;cleanup();report('unavailable');}},30_000);
  const complete=(status:OfflineStatus)=>{if(finished||cancelled)return;finished=true;clearTimeout(timeout);cleanup();report(status);};
  const serviceWorker=environment.serviceWorker;
  void serviceWorker.register(`${environment.base}sw.js`,{scope:environment.base}).then(registration=>{
    if(cancelled||finished)return;
    const script=new URL(`${environment.base}sw.js`,registration.scope).href;
    void serviceWorker.ready.then(active=>{if(active.scope===registration.scope && active.active?.scriptURL===script)complete('ready');}).catch(()=>{});
    if(registration.active?.scriptURL===script){complete('ready');return;}
    const watch=(worker:ServiceWorker|null)=>{
      if(!worker||worker.scriptURL!==script)return;
      const check=()=>{if(worker.state==='activated')complete('ready');else if(worker.state==='redundant')complete('unavailable');};
      worker.addEventListener('statechange',check);listeners.push(()=>worker.removeEventListener('statechange',check));check();
    };
    const update=()=>watch(registration.installing);
    registration.addEventListener('updatefound',update);listeners.push(()=>registration.removeEventListener('updatefound',update));
    watch(registration.installing);
  }).catch(()=>complete('unavailable'));
  return ()=>{cancelled=true;clearTimeout(timeout);cleanup();};
}
