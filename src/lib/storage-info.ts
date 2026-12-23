import {withDeadline} from './deadline';

export interface StorageInfo {persistent:boolean|null;usage:number|null;quota:number|null}
/** Las cifras son estimaciones del origen, no espacio reservado para un proyecto. */
export async function readStorageInfo(storage:Pick<StorageManager,'persisted'|'estimate'>|undefined,signal:AbortSignal):Promise<StorageInfo> {
 if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const persistent=typeof storage?.persisted==='function'?withDeadline(()=>storage.persisted(),signal,5000,'La consulta de persistencia').catch(()=>undefined):Promise.resolve(undefined);
 const estimate=typeof storage?.estimate==='function'?withDeadline(()=>storage.estimate(),signal,5000,'La estimación de almacenamiento').catch(()=>undefined):Promise.resolve(undefined);
 const [p,e]=await Promise.all([persistent,estimate]);if(signal.aborted)throw new DOMException('Cancelado','AbortError');
 const usage=typeof e?.usage==='number'&&Number.isFinite(e.usage)&&e.usage>=0?e.usage:null,quota=typeof e?.quota==='number'&&Number.isFinite(e.quota)&&e.quota>0?e.quota:null;
 return {persistent:typeof p==='boolean'?p:null,usage,quota};
}
export function formatStorageBytes(bytes:number):string {
 if(!Number.isFinite(bytes)||bytes<0)throw new Error('Cantidad de almacenamiento inválida.');
 if(bytes<1024)return `${Math.round(bytes)} B`;const units=['KiB','MiB','GiB','TiB'];let value=bytes/1024,index=0;while(value>=1024&&index<units.length-1){value/=1024;index++;}return `${value.toFixed(1)} ${units[index]}`;
}
