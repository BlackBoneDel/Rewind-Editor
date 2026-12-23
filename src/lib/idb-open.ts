/** Abre IndexedDB sin dejar esperando indefinidamente una pestaña bloqueada. */
export function openEditorDatabase(factory:IDBFactory|undefined,timeoutMs=15000):Promise<IDBDatabase>{
 if(!factory||typeof factory.open!=='function')return Promise.reject(new Error('El navegador no permite acceder al almacenamiento local.'));
 return new Promise((resolve,reject)=>{
  let settled=false,request:IDBOpenDBRequest|undefined;
  const timer=setTimeout(()=>{try{request?.transaction?.abort();}catch{/* ya terminó */}finish(()=>reject(new Error('La apertura del almacenamiento local tardó demasiado. Cierra otras pestañas y vuelve a intentarlo.')));},timeoutMs);
  const finish=(done:()=>void)=>{if(settled)return;settled=true;clearTimeout(timer);done();};
  try{request=factory.open('rewind-editor',1);}catch(error){finish(()=>reject(error));return;}
  const open=request;
  open.onupgradeneeded=()=>{
   if(settled){try{open.transaction?.abort();}catch{/* ya terminó */}return;}
   try{open.result.createObjectStore('projects');open.result.createObjectStore('assets');}
   catch(error){try{open.transaction?.abort();}catch{/* ya terminó */}finish(()=>reject(error));}
  };
  open.onerror=()=>finish(()=>reject(open.error??new Error('No se pudo abrir el almacenamiento local.')));
  open.onsuccess=()=>{
   const db=open.result;
   if(settled){db.close();return;}
   db.onversionchange=()=>db.close();
   finish(()=>resolve(db));
  };
 });
}
