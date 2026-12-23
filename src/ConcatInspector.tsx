import {useEffect,useRef,useState,type ChangeEvent} from 'react';
import {inspectConcatFile,type ConcatInspection} from './lib/concat-inspect';

/** Solo informa: nunca modifica el proyecto abierto ni intenta acceder a rutas del archivo. */
export function ConcatInspector(){
 const [result,setResult]=useState<ConcatInspection|null>(null),[message,setMessage]=useState('');const revision=useRef(0);
 useEffect(()=>()=>{revision.current++;},[]);
 const read=async(event:ChangeEvent<HTMLInputElement>)=>{
  const file=event.currentTarget.files?.[0],token=++revision.current;event.currentTarget.value='';setResult(null);setMessage('');if(!file)return;
  setMessage('Leyendo el JSON local…');try{const data=await inspectConcatFile(file);if(token===revision.current){setResult(data);setMessage('Inspección superficial terminada.');}}catch(error){if(token===revision.current)setMessage(error instanceof Error?error.message:'No se pudo leer el archivo.');}
 };
 const clear=()=>{revision.current++;setResult(null);setMessage('');};
 return <section className="concat-inspector" aria-label="Inspección de Concat"><details><summary>Inspeccionar JSON de Concat (solo lectura)</summary><p>Puedes elegir el documento project.concat o un manifiesto JSON. Cuenta algunos registros del archivo local. No abre ni convierte el proyecto, no accede a rutas referenciadas ni verifica medios o compatibilidad. El archivo original no se modifica ni se sube.</p><label htmlFor="concat-inspection">Elegir JSON de Concat (máximo 2 MiB)</label><input id="concat-inspection" type="file" accept=".json,.concat,application/json" onChange={event=>void read(event)}/>{message&&<p role="status">{message}</p>}{result?.kind==='document'&&<div><p>Marcador observado: documento edición 1. Las tablas pueden contener datos inválidos o desconocidos; esto no es una validación.</p><ul><li>Medios: {result.media}</li><li>Secuencias: {result.sequences}</li><li>Carriles: {result.lanes}</li><li>Elementos: {result.items}</li><li>Secuencias con tasa fraccionaria explícita: {result.fractionalRates}</li><li>Tasas explícitas ilegibles: {result.unreadableRates}</li></ul>{result.hasNeeds&&<p>El documento declara requisitos que no se han evaluado.</p>}{result.unknownTopFields>0&&<p>Campos superiores no reconocidos: {result.unknownTopFields}.</p>}</div>}{result?.kind==='settings'&&<p>Marcador observado: ajustes generales, {result.width} × {result.height} píxeles, tasa {result.rateNum}/{result.rateDen}. No se han evaluado líneas de tiempo ni contenido.</p>}{(message||result)&&<button type="button" onClick={clear}>Borrar informe</button>}</details></section>;
}
