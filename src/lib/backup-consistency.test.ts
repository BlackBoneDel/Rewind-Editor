import { describe, expect, it } from 'vitest';
import { demoProject } from '../core/project';
import { createBackup, readBackup } from './backup';

const hash=async(text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
const file=(text:string)=>new Blob([text],{type:'image/jpeg'});
async function packWithHeader(change:(header:any)=>void){
 const p=demoProject(),backup=await createBackup(p,new Map([['demo-coast',file('original')]]));
 const bytes=new Uint8Array(await backup.arrayBuffer()),oldLength=new DataView(bytes.buffer).getUint32(8,true);
 const header=JSON.parse(new TextDecoder().decode(bytes.slice(12,12+oldLength)));change(header);
 const encoded=new TextEncoder().encode(JSON.stringify(header)),length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,encoded.length,true);
 return new Blob([bytes.slice(0,8),length,encoded,bytes.slice(12+oldLength)]);
}

describe('coherencia de referencias en copias',()=>{
 it.each(['','a','original','😊','archivo con tildes','\u0000', 'a'.repeat(10000)])('acepta la huella correcta para bytes %j',async text=>{
  const p=demoProject();p.assets[0].sha256=await hash(text);const out=await readBackup(await createBackup(p,new Map([['demo-coast',file(text)]])));
  expect(out.project.assets[0].sha256).toBe(await hash(text));expect(await out.files.get('demo-coast')!.text()).toBe(text);
 });
 it.each(['','a','otro','imagen distinta','😊','a'.repeat(5000)])('rechaza crear copia con huella distinta para %j',async text=>{
  const p=demoProject();p.assets[0].sha256=await hash(text+' diferente');await expect(createBackup(p,new Map([['demo-coast',file(text)]]))).rejects.toThrow('huella');
 });
 it('permite crear y leer medios históricos sin huella',async()=>{
  const p=demoProject(),restored=await readBackup(await createBackup(p,new Map([['demo-coast',file('histórico')]])));
  expect(restored.project.assets[0].sha256).toBeUndefined();expect(await restored.files.get('demo-coast')!.text()).toBe('histórico');
 });
 it('no empaqueta un medio marcado sin vincular aunque haya un archivo con el mismo ID',async()=>{
  const p=demoProject();p.assets[0].unlinked=true;await expect(createBackup(p,new Map([['demo-coast',file('ajeno')]]))).rejects.toThrow('vuelve a vincularlo');
 });
 it('permite un medio explícitamente vinculado',async()=>{
  const p=demoProject();p.assets[0].unlinked=false;expect((await readBackup(await createBackup(p,new Map([['demo-coast',file('vinculado')]])))).files.size).toBe(1);
 });
 it('rechaza una huella inconsistente en el proyecto de una copia',async()=>{
  const other=await hash('otro');await expect(readBackup(await packWithHeader(h=>{h.project.assets[0].sha256=other;}))).rejects.toThrow('referencia');
 });
 it('acepta una huella de proyecto que coincide con el índice y los bytes',async()=>{
  const expected=await hash('original');const result=await readBackup(await packWithHeader(h=>{h.project.assets[0].sha256=expected;}));expect(await result.files.get('demo-coast')!.text()).toBe('original');
 });
 it('rechaza una referencia marcada sin vincular en una copia',async()=>{
  await expect(readBackup(await packWithHeader(h=>{h.project.assets[0].unlinked=true;}))).rejects.toThrow('referencia');
 });
 it('no confunde un indicador falso con una referencia sin vincular',async()=>{
  const result=await readBackup(await packWithHeader(h=>{h.project.assets[0].unlinked=false;}));expect(result.files.size).toBe(1);
 });
 it('rechaza bytes que no coinciden incluso si coinciden las dos huellas declaradas',async()=>{
  const other=await hash('otro');await expect(readBackup(await packWithHeader(h=>{h.project.assets[0].sha256=other;h.entries[0].sha256=other;}))).rejects.toThrow('dañado');
 });
 it('comprueba la referencia de cada recurso, no solo del primero',async()=>{
  const p=demoProject();p.assets.push({...p.assets[0],id:'second',sha256:await hash('incorrecto')});await expect(createBackup(p,new Map([['demo-coast',file('primero')],['second',file('segundo')]]))).rejects.toThrow('huella');
 });
 it('congela tanto el proyecto como el mapa de archivos antes de esperar',async()=>{
  let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve;});
  class SlowBlob extends Blob { override stream():ReturnType<Blob['stream']>{const reader=super.stream().getReader();return new ReadableStream({async pull(controller){await gate;const next=await reader.read();if(next.done)controller.close();else controller.enqueue(next.value);}});} }
  const p=demoProject();p.assets.push({...p.assets[0],id:'second',name:'segundo'});
  const files=new Map([['demo-coast',new SlowBlob(['primero'])],['second',file('segundo')]]);
  const promise=createBackup(p,files);p.name='cambiado';p.assets[1].name='alterado';p.assets[1].id='other';files.set('second',file('distinto'));files.delete('demo-coast');release();
  const restored=await readBackup(await promise);expect(restored.project.name).toBe('Un buen comienzo');expect(restored.project.assets[1].id).toBe('second');expect(restored.project.assets[1].name).toBe('segundo');expect(await restored.files.get('demo-coast')!.text()).toBe('primero');expect(await restored.files.get('second')!.text()).toBe('segundo');
 });
 it('no modifica el objeto original ni el mapa al crear una copia',async()=>{
  const p=demoProject(),before=structuredClone(p),f=file('contenido'),files=new Map([['demo-coast',f]]);await createBackup(p,files);expect(p).toEqual(before);expect(files.get('demo-coast')).toBe(f);
 });
});

it('calcula la huella de una copia por bloques sin pedir todo el archivo como ArrayBuffer',async()=>{
 class StreamOnly extends Blob{override arrayBuffer():Promise<ArrayBuffer>{throw new Error('no se debe cargar completo');}override stream():ReturnType<Blob['stream']>{return new ReadableStream({start(controller){controller.enqueue(new TextEncoder().encode('contenido por bloques'));controller.close();}});}}
 const p=demoProject(),source=new StreamOnly(['contenido por bloques'],{type:'image/png'});const packed=await createBackup(p,new Map([['demo-coast',source]]));const restored=await readBackup(packed);expect(await restored.files.get('demo-coast')!.text()).toBe('contenido por bloques');expect(restored.hashes.get('demo-coast')).toBe(await hash('contenido por bloques'));
});
