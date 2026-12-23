import {useCallback,useEffect,useRef,useState} from 'react';
import {createVideoProxy} from './lib/video-proxy';

type Status={name:string;state:'working'|'ready'|'failed';detail?:string}|null;
/** Caché por identidad del original, como máximo tres vídeos ligeros en memoria. */
export function useVideoProxies(){
 const entries=useRef(new Map<Blob,string>()),active=useRef<{controller:AbortController;blob:Blob}|null>(null);
 const [version,setVersion]=useState(0),[status,setStatus]=useState<Status>(null);
 const cancel=useCallback(()=>{active.current?.controller.abort();active.current=null;setStatus(null);},[]);
 const start=useCallback(async(blob:Blob,name:string,isCurrent:()=>boolean)=>{
  active.current?.controller.abort();const controller=new AbortController();active.current={controller,blob};setStatus({name,state:'working'});
  try{
   const proxy=await createVideoProxy(blob,controller.signal);
   if(controller.signal.aborted||active.current?.controller!==controller)return;if(!isCurrent()){setStatus(null);return;}
   const url=URL.createObjectURL(proxy),old=entries.current.get(blob);if(old)URL.revokeObjectURL(old);
   entries.current.delete(blob);entries.current.set(blob,url);
   while(entries.current.size>3){const key=entries.current.keys().next().value!;URL.revokeObjectURL(entries.current.get(key)!);entries.current.delete(key);}
   setVersion(v=>v+1);setStatus({name,state:'ready'});
  }catch(error){if(!controller.signal.aborted&&active.current?.controller===controller)setStatus({name,state:'failed',detail:error instanceof Error?error.message:'Error desconocido.'});}
  finally{if(active.current?.controller===controller)active.current=null;}
 },[]);
 const forget=useCallback((blob:Blob)=>{if(active.current?.blob===blob){active.current.controller.abort();active.current=null;}const url=entries.current.get(blob);if(url){URL.revokeObjectURL(url);entries.current.delete(blob);setVersion(v=>v+1);}setStatus(null);},[]);
 const clear=useCallback(()=>{active.current?.controller.abort();active.current=null;for(const url of entries.current.values())URL.revokeObjectURL(url);entries.current.clear();setVersion(v=>v+1);setStatus(null);},[]);
 useEffect(()=>()=>{active.current?.controller.abort();active.current=null;for(const url of entries.current.values())URL.revokeObjectURL(url);entries.current.clear();},[]);
 return {entries:entries.current,version,status,start,cancel,forget,clear};
}
