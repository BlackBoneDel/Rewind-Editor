export type EditorLock = { mode:'owner'|'readonly'|'uncoordinated'; release:()=>void };
/** Mantiene el Web Lock mientras la pestaña puede escribir. No fuerza ni roba el bloqueo. */
export function acquireEditorLock(manager:LockManager|undefined):Promise<EditorLock> {
  if(!manager || typeof manager.request!=='function')return Promise.resolve({mode:'uncoordinated',release:()=>{}});
  return new Promise(resolve=>{
    let settled=false,releaseHold=()=>{};
    const decide=(value:EditorLock)=>{if(!settled){settled=true;resolve(value);}};
    const hold=new Promise<void>(release=>{releaseHold=release;});
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),3000);
    try {
      void manager.request('rewind-editor-writer',{mode:'exclusive',signal:controller.signal},lock=>{
        clearTimeout(timeout);
        if(!lock){decide({mode:'readonly',release:()=>{}});return;}
        decide({mode:'owner',release:releaseHold});return hold;
      }).catch(()=>{clearTimeout(timeout);decide({mode:'readonly',release:()=>{}});});
    }catch{clearTimeout(timeout);decide({mode:'readonly',release:()=>{}});}
  });
}
