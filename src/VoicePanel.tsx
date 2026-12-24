import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {transcribeVoice} from './lib/voice';

/** Una grabación elegida, sin micrófono ni conexión; la salida nunca ejecuta acciones. */
export function VoicePanel({disabled,onUse}:{disabled:boolean;onUse:(text:string)=>void}){
 const [model,setModel]=useState<File|null>(null),[audio,setAudio]=useState<File|null>(null),[busy,setBusy]=useState(false),[status,setStatus]=useState(''),[text,setText]=useState('');
 const pending=useRef<AbortController|null>(null);
 useEffect(()=>()=>{pending.current?.abort();pending.current=null;},[]);
 const reset=(event:ChangeEvent<HTMLInputElement>,kind:'model'|'audio')=>{pending.current?.abort();pending.current=null;setBusy(false);setStatus('');setText('');const file=event.currentTarget.files?.[0]??null;if(kind==='model')setModel(file);else setAudio(file);};
 const start=async()=>{
  if(disabled||pending.current||!model||!audio)return;
  const controller=new AbortController();pending.current=controller;setBusy(true);setText('');setStatus('Preparando audio…');
  try{const transcript=await transcribeVoice(model,audio,controller.signal,message=>{if(pending.current===controller)setStatus(message);});if(pending.current===controller){setText(transcript);setStatus(transcript?'Revisa y corrige la transcripción.':'No se reconocieron palabras.');}}
  catch(error){if(pending.current===controller)setStatus(controller.signal.aborted?'Transcripción cancelada.':error instanceof Error?error.message:'No se pudo transcribir.');}
  finally{if(pending.current===controller){pending.current=null;setBusy(false);}}
 };
 const cancel=()=>{pending.current?.abort();pending.current=null;setBusy(false);setStatus('Transcripción cancelada.');};
 return <details className="voice-lab"><summary>Transcribir una grabación local (experimental)</summary>
  <p>Whisper base q5_1 en este dispositivo. Elige tú el modelo y un WAV PCM mono de 16 bits y 16 kHz, de 0,1 a 15 segundos. No se activa el micrófono ni se guardan o envían archivos. El modelo no está incluido. La carga puede tardar y consumir mucha memoria.</p>
  <p><a href="https://github.com/BlackBoneDel/Rewind-Editor/blob/main/docs/EXPERIMENTO-ASISTENTE.md" target="_blank" rel="noreferrer">Información del modelo, origen y límites</a> · <a href={`${import.meta.env.BASE_URL}licenses/whisper-node-MIT.txt`} target="_blank" rel="noreferrer">Licencia del motor</a></p>
  <label htmlFor="voice-model">Modelo local Whisper base q5_1</label><input id="voice-model" type="file" accept=".bin,application/octet-stream" disabled={busy} onChange={e=>reset(e,'model')}/>
  <label htmlFor="voice-audio">Grabación WAV local</label><input id="voice-audio" type="file" accept=".wav,audio/wav" disabled={busy} onChange={e=>reset(e,'audio')}/>
  <button type="button" className="secondary-button" disabled={disabled||busy||!model||!audio} onClick={()=>void start()}>Transcribir grabación</button>{busy&&<button type="button" className="secondary-button" onClick={cancel}>Cancelar transcripción</button>}
  {status&&<p role="status">{status}</p>}{text&&<><label htmlFor="voice-result">Transcripción editable</label><textarea id="voice-result" maxLength={2000} value={text} onChange={e=>setText(e.target.value)}/><p>Puede equivocarse o inventar palabras. La transcripción no modifica el proyecto.</p><button type="button" className="secondary-button" disabled={disabled||busy} onClick={()=>onUse(text)}>Usar como orden</button></>}
 </details>;
}
