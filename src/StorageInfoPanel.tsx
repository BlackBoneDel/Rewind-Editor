import {useEffect,useRef,useState} from 'react';
import {withDeadline} from './lib/deadline';
import {formatStorageBytes,readStorageInfo,type StorageInfo} from './lib/storage-info';

export function StorageInfoPanel(){
 const [info,setInfo]=useState<StorageInfo|null>(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');const active=useRef<AbortController|null>(null),mounted=useRef(false);
 const storage=typeof navigator==='undefined'?undefined:navigator.storage;
 const refresh=async()=>{if(active.current)return;const c=new AbortController();active.current=c;setBusy(true);setNotice('');try{const next=await readStorageInfo(storage,c.signal);if(!c.signal.aborted&&mounted.current)setInfo(next);}catch{if(!c.signal.aborted&&mounted.current)setNotice('No se pudo consultar el almacenamiento.');}finally{if(active.current===c){active.current=null;if(mounted.current)setBusy(false);}}};
 useEffect(()=>{mounted.current=true;void refresh();return()=>{mounted.current=false;active.current?.abort();active.current=null;};},[]);
 const request=async()=>{if(active.current||typeof storage?.persist!=='function')return;const c=new AbortController();active.current=c;setBusy(true);setNotice('');try{
  // Invocar directamente desde el clic para conservar la activación del usuario.
  const pending=storage.persist();const granted=await withDeadline(()=>pending,c.signal,30000,'La solicitud de persistencia');if(c.signal.aborted||!mounted.current)return;
  setNotice(granted?'El navegador concedió almacenamiento persistente.':'El navegador no concedió almacenamiento persistente.');const next=await readStorageInfo(storage,c.signal);if(!c.signal.aborted&&mounted.current)setInfo({...next,persistent:next.persistent??granted});
 }catch{if(!c.signal.aborted&&mounted.current)setNotice('No se pudo confirmar la solicitud. Actualiza el estado para comprobarla.');}finally{if(active.current===c){active.current=null;if(mounted.current)setBusy(false);}}};
 return <section className="storage-info" aria-label="Protección del almacenamiento"><details><summary>Protección del almacenamiento local</summary><p>El navegador puede borrar datos locales; una copia externa sigue siendo necesaria, incluso con persistencia concedida.</p><div aria-live="polite"><p>{info?.persistent===true?'Persistencia concedida por el navegador.':info?.persistent===false?'Almacenamiento sin persistencia concedida.':busy?'Consultando almacenamiento…':'Estado de persistencia desconocido.'}</p>{info?.usage!==null&&info?.usage!==undefined&&<p>Uso estimado del sitio: {formatStorageBytes(info.usage)}{info.quota!==null?` de ${formatStorageBytes(info.quota)}`:''}. No es espacio reservado.</p>}{notice&&<p>{notice}</p>}</div><div><button type="button" disabled={busy} onClick={()=>void refresh()}>Actualizar estado de almacenamiento</button><button type="button" disabled={busy||typeof storage?.persist!=='function'||info?.persistent===true} onClick={()=>void request()}>Solicitar almacenamiento persistente</button></div>{typeof storage?.persist!=='function'&&<p>Este navegador no ofrece la solicitud de persistencia.</p>}</details></section>;
}
