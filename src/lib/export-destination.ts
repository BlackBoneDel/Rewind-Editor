import {withDeadline} from './deadline';

/**
 * El selector debe invocarse directamente desde el gesto del usuario. La API
 * nativa no es cancelable: si responde tarde, se ignora. Si createWritable
 * responde tras cancelar, se solicita abortar ese stream sin escribir en él.
 */
export async function openExportDestination(
 picker:(options:unknown)=>Promise<FileSystemFileHandle>,options:unknown,signal:AbortSignal,
):Promise<FileSystemWritableFileStream>{
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const selection=picker(options);
 const handle=await withDeadline(()=>selection,signal,300_000,'La selección de archivo');
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 let abandoned=false,cleaned=false,created:FileSystemWritableFileStream|undefined;
 const cleanup=()=>{if(created&&!cleaned){cleaned=true;try{void created.abort().catch(()=>{});}catch{/* limpieza de mejor esfuerzo */}}};
 const pending=Promise.resolve().then(()=>{if(signal.aborted)throw new DOMException('Cancelado','AbortError');return handle.createWritable();}).then(value=>{created=value;if(abandoned)cleanup();return value;});
 try{
  const stream=await withDeadline(()=>pending,signal,30_000,'La apertura del archivo');
  if(signal.aborted)throw new DOMException('Cancelado','AbortError');
  return stream;
 }catch(error){abandoned=true;cleanup();throw error;}
}
