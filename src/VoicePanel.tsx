import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {transcribeVoice} from './lib/voice';
import {captureVoice} from './lib/voice-capture';

/** La captura requiere una acción y permiso explícitos; la salida nunca ejecuta acciones. */
export function VoicePanel({disabled,onUse}:{disabled:boolean;onUse:(text:string)=>void}){
 const [model,setModel]=useState<File|null>(null),[audio,setAudio]=useState<Blob|null>(null),[audioName,setAudioName]=useState(''),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[text,setText]=useState('');
 const [recorded,setRecorded]=useState(false),[preview,setPreview]=useState<{audio:Blob;url:string}|null>(null);
 const [capture,setCapture]=useState<'idle'|'requesting'|'recording'|'processing'>('idle'),[captureStatus,setCaptureStatus]=useState('');
 const pending=useRef<AbortController|null>(null),capturing=useRef<AbortController|null>(null),stopRecording=useRef<(()=>void)|null>(null),audioInput=useRef<HTMLInputElement|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;capturing.current?.abort();capturing.current=null;stopRecording.current=null;},[]);
 useEffect(()=>{if(!audio||!recorded){setPreview(null);return;}const url=URL.createObjectURL(audio);setPreview({audio,url});return()=>URL.revokeObjectURL(url);},[audio,recorded]);
 useEffect(()=>{if(disabled&&capturing.current){capturing.current.abort();capturing.current=null;stopRecording.current=null;setCapture('idle');setCaptureStatus('Grabación cancelada porque el editor está ocupado.');}},[disabled]);
 useEffect(()=>{const hide=()=>{if(!capturing.current)return;capturing.current.abort();capturing.current=null;stopRecording.current=null;setCapture('idle');setCaptureStatus('Grabación cancelada al salir de la página.');};const visibility=()=>{if(document.visibilityState==='hidden')hide();};document.addEventListener('visibilitychange',visibility);window.addEventListener('pagehide',hide);return()=>{document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',hide);};},[]);
 const cancelCapture=()=>{if(!capturing.current)return;capturing.current.abort();capturing.current=null;stopRecording.current=null;setCapture('idle');setCaptureStatus('Grabación cancelada; micrófono apagado.');};
 const reset=(event:ChangeEvent<HTMLInputElement>,kind:'model'|'audio')=>{pending.current?.abort();pending.current=null;setBusy(false);setStatus('');setText('');const file=event.currentTarget.files?.[0]??null;if(kind==='model')setModel(file);else{setAudio(file);setRecorded(false);setAudioName(file?.name??'');setCaptureStatus('');}};
 const record=async()=>{
  if(disabled||busy||capturing.current)return;const controller=new AbortController();capturing.current=controller;setAudio(null);setRecorded(false);setAudioName('');if(audioInput.current)audioInput.current.value='';setText('');setStatus('');setCapture('requesting');setCaptureStatus('Solicitando permiso para el micrófono…');
  try{const wav=await captureVoice(controller.signal,stop=>{if(capturing.current!==controller){controller.abort();return;}stopRecording.current=stop;setCapture('recording');setCaptureStatus('Micrófono activo: grabando hasta 15 segundos.');},()=>{if(capturing.current===controller){setCapture('processing');setCaptureStatus('Micrófono apagado; preparando grabación…');}});if(capturing.current===controller){setAudio(wav);setRecorded(true);setAudioName('Grabación temporal del micrófono');setCaptureStatus('Grabación lista. Micrófono apagado; revisa la transcripción antes de usarla.');}}
  catch(error){if(capturing.current===controller)setCaptureStatus(controller.signal.aborted?'Grabación cancelada; micrófono apagado.':error instanceof Error?error.message:'No se pudo grabar.');}
  finally{if(capturing.current===controller){capturing.current=null;stopRecording.current=null;setCapture('idle');}}
 };
 const start=async()=>{
  if(disabled||pending.current||capturing.current||!model||!audio)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setText('');setStatus('Preparando audio…');
  try{const transcript=await transcribeVoice(model,audio,controller.signal,message=>{if(pending.current===controller)setStatus(message);});if(pending.current===controller){setText(transcript);setStatus(transcript?'Revisa y corrige la transcripción.':'No se reconocieron palabras.');}}
  catch(error){if(pending.current===controller)setStatus(controller.signal.aborted?'Transcripción cancelada.':error instanceof Error?error.message:'No se pudo transcribir.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 };
 const cancel=()=>{pending.current?.abort();pending.current=null;setBusy(false);setStatus('Transcripción cancelada.');};
 return <details className="voice-lab" onToggle={e=>{if(!e.currentTarget.open)cancelCapture();}}><summary>Transcribir una grabación local (experimental)</summary>
  <p>Whisper base q5_1 en este dispositivo. Elige un WAV PCM mono de 16 bits y 16 kHz, de 0,1 a 15 segundos, o graba con permiso. No se guardan ni envían archivos de usuario. El modelo no está incluido. La carga puede tardar y consumir mucha memoria.</p>
  <p><a href="https://github.com/BlackBoneDel/Rewind-Editor/blob/main/docs/EXPERIMENTO-ASISTENTE.md" target="_blank" rel="noreferrer">Información del modelo, origen y límites</a> · <a href={`${import.meta.env.BASE_URL}licenses/whisper-node-MIT.txt`} target="_blank" rel="noreferrer">Licencia del motor</a></p>
  <label htmlFor="voice-model">Modelo local Whisper base q5_1</label><input id="voice-model" type="file" accept=".bin,application/octet-stream" disabled={busy||capture!=='idle'} onChange={e=>reset(e,'model')}/>
  <label htmlFor="voice-audio">Grabación WAV local</label><input ref={audioInput} id="voice-audio" type="file" accept=".wav,audio/wav" disabled={busy||capture!=='idle'} onChange={e=>reset(e,'audio')}/>
  {audioName&&<p>Audio seleccionado: {audioName}</p>}{recorded&&preview?.audio===audio&&<audio controls src={preview.url} aria-label="Escuchar grabación temporal"/>}
  {capture==='idle'?<button type="button" className="secondary-button" disabled={disabled||busy} onClick={()=>void record()}>Grabar con micrófono</button>:<><button type="button" className="secondary-button" disabled={capture!=='recording'} onClick={()=>{setCapture('processing');setCaptureStatus('Micrófono apagado; preparando grabación…');stopRecording.current?.();}}>Detener y conservar</button><button type="button" className="secondary-button" onClick={cancelCapture}>Cancelar grabación</button></>}
  {captureStatus&&<p role="status">{captureStatus}</p>}
  <button type="button" className="secondary-button" disabled={disabled||busy||capture!=='idle'||!model||!audio} onClick={()=>void start()}>Transcribir grabación</button>{busy&&<button type="button" className="secondary-button" onClick={cancel}>Cancelar transcripción</button>}
  {status&&<p role="status">{status}</p>}{text&&<><label htmlFor="voice-result">Transcripción editable</label><textarea id="voice-result" maxLength={2000} value={text} onChange={e=>setText(e.target.value)}/><p>Puede equivocarse o inventar palabras. La transcripción no modifica el proyecto.</p><button type="button" className="secondary-button" disabled={disabled||busy} onClick={()=>onUse(text)}>Usar como orden</button></>}
 </details>;
}
