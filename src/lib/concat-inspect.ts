/** Inspección superficial y de solo lectura; no valida ni convierte proyectos. */
export const MAX_CONCAT_INSPECTION_BYTES=2*1024*1024;
type ObjectRecord=Record<string,unknown>;
export type ConcatInspection={kind:'document';media:number;sequences:number;lanes:number;items:number;fractionalRates:number;unreadableRates:number;hasNeeds:boolean;unknownTopFields:number}|{kind:'settings';width:number;height:number;rateNum:number;rateDen:number};
const object=(v:unknown):v is ObjectRecord=>typeof v==='object'&&v!==null&&!Array.isArray(v);
const positiveInteger=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>0;
const own=(v:ObjectRecord,k:string)=>Object.prototype.hasOwnProperty.call(v,k);

/** Reconoce marcadores observados en la referencia; no garantiza que el archivo sea válido. */
export function inspectConcatDocument(value:unknown):ConcatInspection {
 if(!object(value))throw new Error('El archivo no contiene un objeto JSON.');
 if(own(value,'concat-project')){
  if(value['concat-project']!==1)throw new Error('La edición del documento no es la 1 observada; no se puede inspeccionar.');
  const getTable=(name:string):ObjectRecord=>{if(!own(value,name))return {};const table=value[name];if(!object(table))throw new Error(`La tabla ${name} no es un objeto.`);return table;};
  const media=getTable('media'),sequences=getTable('sequences'),lanes=getTable('lanes'),items=getTable('items');
  const counts=[media,sequences,lanes,items].map(table=>Object.keys(table).length);
  if(counts.some(count=>count>20000))throw new Error('Una tabla supera el límite de 20.000 registros para esta inspección.');
  let fractionalRates=0,unreadableRates=0;
  for(const sequence of Object.values(sequences)){
   if(!object(sequence)||!own(sequence,'frame'))continue;
   const frame=sequence.frame;if(!object(frame)||!own(frame,'rate'))continue;
   const rate=frame.rate;if(!object(rate)||!positiveInteger(rate.num)||!positiveInteger(rate.den)){unreadableRates++;continue;}
   if(rate.num%rate.den!==0)fractionalRates++;
  }
  const known=new Set(['concat-project','mint','view','cover','fonts','media','sequences','lanes','items','needs','derived']);
  return {kind:'document',media:counts[0],sequences:counts[1],lanes:counts[2],items:counts[3],fractionalRates,unreadableRates,hasNeeds:own(value,'needs'),unknownTopFields:Object.keys(value).filter(key=>!known.has(key)).length};
 }
 // Algunos manifiestos recién creados contienen solo ajustes generales.
 if((typeof value.concat==='string'||typeof value.wolfcut==='string')&&object(value.video)){
  const video=value.video;if(!positiveInteger(video.width)||!positiveInteger(video.height)||!positiveInteger(video.rateNum)||!positiveInteger(video.rateDen))throw new Error('Los ajustes de vídeo no tienen dimensiones o tasa válidas.');
  return {kind:'settings',width:video.width,height:video.height,rateNum:video.rateNum,rateDen:video.rateDen};
 }
 throw new Error('No se encontró un marcador de formato Concat reconocido.');
}

export async function inspectConcatFile(file:Blob):Promise<ConcatInspection>{
 if(!file.size||file.size>MAX_CONCAT_INSPECTION_BYTES)throw new Error('Elige un JSON de hasta 2 MiB.');
 let text:string;try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());}catch{throw new Error('No se pudo leer el archivo como UTF-8.');}
 let value:unknown;try{value=JSON.parse(text);}catch{throw new Error('El archivo no es JSON válido.');}
 return inspectConcatDocument(value);
}
