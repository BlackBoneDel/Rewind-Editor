import {ConcatInspector} from './ConcatInspector';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Clapperboard, Film, FolderOpen, HardDrive, Layers2, LockKeyhole, Plus, Sparkles, Trash2 } from 'lucide-react';
import { demoProject, makeClip, uid, type Project } from './core/project';
import { acquireEditorLock } from './lib/lock';
import { inspectFile } from './lib/media';
import { registerOffline } from './lib/offline';
import { createStoredProject, deleteAsset, deleteStoredProject, listStoredProjects, saveAsset, storageMessage, type ProjectSummary } from './lib/storage';
import './home.css';

const presets=[
  {id:'full-hd',name:'Horizontal · 1080p',width:1920,height:1080,description:'YouTube y pantalla panorámica'},
  {id:'hd',name:'Horizontal · 720p',width:1280,height:720,description:'Una opción más ligera'},
  {id:'vertical',name:'Vertical · 1080p',width:1080,height:1920,description:'Historias, Shorts y Reels'},
  {id:'square',name:'Cuadrado · 1080p',width:1080,height:1080,description:'Publicaciones cuadradas'},
  {id:'4k',name:'Horizontal · 4K',width:3840,height:2160,description:'Lienzo de alta resolución'},
] as const;
function blankProject(name:string,width:number,height:number,fps:number):Project {
  const p=demoProject();return {...p,name,width,height,fps,assets:[],clips:[]};
}
function projectURL(id:string){return `${import.meta.env.BASE_URL}?project=${encodeURIComponent(id)}`;}

export default function Home({invalidLink=false}:{invalidLink?:boolean}){
  const [projects,setProjects]=useState<ProjectSummary[]>([]),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false);
  const [name,setName]=useState('Mi nuevo proyecto'),[preset,setPreset]=useState<string>('full-hd'),[fps,setFps]=useState(30);
  const [message,setMessage]=useState(invalidLink?'El enlace del proyecto no es válido.':'');
  const [offline,setOffline]=useState<'preparing'|'ready'|'unavailable'|null>(null),pending=useRef(false);
  const selected=presets.find(p=>p.id===preset)??presets[0];
  useEffect(()=>{let cancelled=false;void listStoredProjects().then(items=>{if(!cancelled)setProjects(items);}).catch(error=>{if(!cancelled)setMessage(storageMessage(error));}).finally(()=>{if(!cancelled)setLoading(false);});return()=>{cancelled=true;};},[]);
  useEffect(()=>registerOffline(setOffline,{enabled:import.meta.env.PROD,secure:window.isSecureContext,serviceWorker:navigator.serviceWorker,base:import.meta.env.BASE_URL}),[]);
  const create=async(sample:boolean)=>{
    if(pending.current||loading)return;pending.current=true;setBusy(true);setMessage('');
    let assetId:string|undefined,stored=false,lock:Awaited<ReturnType<typeof acquireEditorLock>>|undefined;
    try{
      lock=await acquireEditorLock(navigator.locks);
      if(lock.mode==='readonly')throw new Error('Hay otra pestaña editando. Ciérrala antes de crear un proyecto.');
      const title=sample?'Proyecto de prueba':name.trim().slice(0,100);
      if(!title)throw new Error('Escribe un nombre para el proyecto.');
      const p=sample?blankProject(title,1920,1080,30):blankProject(title,selected.width,selected.height,fps);
      if(sample){
        const response=await fetch(`${import.meta.env.BASE_URL}demo/movimiento.webm`);
        if(!response.ok)throw new Error('No se pudo cargar el video de prueba incluido.');
        const source=await response.blob(),file=new File([source],'movimiento.webm',{type:'video/webm'});
        const asset=await inspectFile(file);await saveAsset(asset.id,file);assetId=asset.id;
        p.assets=[asset];p.clips=[makeClip(asset,'video-1',0)];
      }
      const id=uid();await createStoredProject(id,p);stored=true;
      lock.release();lock=undefined;window.location.assign(projectURL(id));
    }catch(error){
      if(assetId&&!stored)await deleteAsset(assetId).catch(()=>{});
      setMessage(storageMessage(error));
    }finally{lock?.release();pending.current=false;setBusy(false);}
  };
  const remove=async(project:ProjectSummary)=>{
    if(pending.current||!window.confirm(`¿Eliminar “${project.name||'Sin título'}” y sus versiones anteriores? No se puede deshacer. Los archivos de medios locales se conservarán.`))return;
    pending.current=true;setBusy(true);setMessage('');let lock:Awaited<ReturnType<typeof acquireEditorLock>>|undefined;
    try{
      lock=await acquireEditorLock(navigator.locks);
      if(lock.mode!=='owner')throw new Error(lock.mode==='readonly'?'Hay otra pestaña editando. Ciérrala antes de eliminar un proyecto.':'Este navegador no permite coordinar pestañas; no se puede eliminar el proyecto con seguridad.');
      await deleteStoredProject(project.id);setProjects(await listStoredProjects());
    }catch(error){setMessage(storageMessage(error));}finally{lock?.release();pending.current=false;setBusy(false);}
  };
  const submit=(event:FormEvent)=>{event.preventDefault();void create(false);};
  return <div className="home">
    <header className="home-top"><a href={import.meta.env.BASE_URL} className="home-brand" aria-label="rewind. BETA, inicio"><span className="home-brand-mark">◀◀</span><strong>rewind<span>.</span></strong><small>BETA</small></a><div className="home-top-right"><span><LockKeyhole size={14}/> Tus archivos se quedan aquí</span><span className="home-version">EDITOR LOCAL</span></div></header>
    <main className="home-main">
      <div className="home-intro"><div><span className="home-eyebrow"><span/> TU ESPACIO CREATIVO</span><h1>Una idea. <em>Tu historia.</em></h1><p>Todo lo que necesitas para empezar a crear, en un solo lugar.</p></div><span className="home-local-badge"><span/> GUARDADO LOCAL</span></div>
      {message&&<div className="home-message" role="alert">{message}<button type="button" aria-label="Cerrar aviso" onClick={()=>setMessage('')}>×</button></div>}
      <div className="home-grid">
        <section className="home-left" aria-label="Proyectos y ejemplo">
          <div className="sample-card"><div className="sample-copy"><span className="home-card-kicker"><Sparkles size={14}/> EMPIEZA EXPLORANDO</span><h2>Una pequeña prueba.<br/><em>Grandes ideas.</em></h2><p>Abre un video corto incluido y prueba la línea de tiempo sin buscar archivos.</p><button type="button" className="home-primary" disabled={busy||loading} onClick={()=>void create(true)}><Film size={16}/> Probar con el video incluido <ArrowRight size={16}/></button><span className="sample-hint">3 segundos · Sin audio · Sin descargas externas</span></div><div className="sample-visual"><div className="sample-video-frame"><video src={`${import.meta.env.BASE_URL}demo/movimiento.webm`} muted loop autoPlay playsInline aria-label="Vista previa del video de prueba incluido"/><span className="sample-tag"><span/> VIDEO INCLUIDO</span><span className="sample-time">00:03</span></div><div className="sample-track"><span/><i/><i/><i/><i/><i/><i/><i/><b/></div></div></div>
          <div className="projects-title"><div><span className="home-eyebrow">TU BIBLIOTECA</span><h2>Proyectos recientes <span>{projects.length}</span></h2></div><span className="projects-note">Guardados en este navegador</span></div>
          {loading?<div className="projects-empty">Cargando proyectos locales…</div>:projects.length===0?<div className="projects-empty"><div className="empty-icon"><FolderOpen size={20}/></div><div><strong>Tus proyectos aparecerán aquí</strong><p>Crea uno nuevo o empieza con el video de prueba.</p></div></div>:<div className="project-list">{projects.map(project=><div key={project.id} className="project-card"><a href={projectURL(project.id)}><span className="home-sr-only">Abrir proyecto </span><div className="project-icon"><Clapperboard size={21}/></div><div className="project-details"><strong>{project.name||'Sin título'}</strong><span>{project.damaged?'Necesita recuperación':`${project.width} × ${project.height} · ${project.fps} fps`}</span></div><ArrowRight size={17}/></a><button type="button" className="project-delete" aria-label={`Eliminar proyecto ${project.name||'Sin título'}`} disabled={busy} onClick={()=>void remove(project)}><Trash2 size={16}/></button></div>)}</div>}
          <ConcatInspector/>
        </section>
        <aside className="create-card"><div className="create-card-heading"><div className="create-icon"><Plus size={21}/></div><div><span className="home-eyebrow">EMPIEZA DESDE CERO</span><h2>Nuevo proyecto</h2></div></div><p>Elige un formato para tu lienzo. Puedes importar tus archivos después.</p><form onSubmit={submit}><label htmlFor="new-name">Nombre del proyecto</label><input id="new-name" value={name} maxLength={100} onChange={event=>setName(event.target.value)} placeholder="Mi nuevo proyecto" disabled={busy}/><label htmlFor="new-preset">Formato del lienzo</label><select id="new-preset" value={preset} onChange={event=>setPreset(event.target.value)} disabled={busy}>{presets.map(item=><option key={item.id} value={item.id}>{item.name} · {item.width} × {item.height}</option>)}</select><div className="preset-description"><Layers2 size={15}/><span>{selected.description}<small>{selected.width} × {selected.height} píxeles</small></span></div><label htmlFor="new-fps">Fotogramas por segundo</label><select id="new-fps" value={fps} onChange={event=>setFps(Number(event.target.value))} disabled={busy}>{[24,25,30,50,60].map(value=><option key={value} value={value}>{value} fps</option>)}</select><button type="submit" className="home-create" disabled={busy||loading||!name.trim()}>{busy?'Preparando proyecto…':<><Plus size={17}/> Crear proyecto <ArrowRight size={16}/></>}</button><small className="create-footnote">La resolución de exportación se elige al exportar y depende de tu navegador.</small></form><div className="home-offline"><HardDrive size={17}/><span><strong>Tu trabajo, en tu dispositivo</strong><small>{offline==='ready'?'Aplicación preparada para abrir sin conexión.':offline==='preparing'?'Preparando aplicación sin conexión…':offline==='unavailable'?'Modo sin conexión no disponible aquí.':'Sin cuentas. Sin subir archivos.'}</small></span></div><details className="install-help"><summary>Añadir Rewind a la pantalla de inicio</summary><p><strong>iPhone:</strong> abre el menú Compartir y elige «Añadir a pantalla de inicio». Si aparece, deja activado «Abrir como app».</p><p><strong>Android:</strong> abre el menú del navegador y elige «Instalar aplicación» o «Añadir a pantalla de inicio».</p><p>La app instalada puede tener almacenamiento separado del navegador, especialmente en iPhone. Antes de cambiar, descarga una copia .rewindpack de tus proyectos y consérvala fuera del dispositivo.</p></details></aside>
      </div>
      <footer className="home-footer"><span>REWIND EDITOR <b>·</b> BETA</span><span>Hecho para crear, no para complicar.</span><span>Sin marcas de agua <b>·</b> Sin cuenta</span></footer>
    </main>
  </div>;
}
