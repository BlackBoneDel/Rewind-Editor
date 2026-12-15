import { describe,expect,it } from 'vitest';
import { demoProject } from '../core/project';
import { readBackup } from './backup';

const emptyHash='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const digest=async(s:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
function pack(header:unknown,payload:BlobPart[]=[]):Blob{
 const json=new TextEncoder().encode(JSON.stringify(header)),size=new Uint8Array(4);new DataView(size.buffer).setUint32(0,json.length,true);
 return new Blob(['REWIND1\n',size,json,...payload]);
}
function emptyEntries(ids:string[]){
 const project=demoProject(),base=project.assets[0];project.clips=[];project.assets=ids.map((id,i)=>({...base,id,name:`medio ${i}`,mime:`image/test-${i}`}));
 return {version:1,project,entries:[...ids].reverse().map(id=>({id,size:0,sha256:emptyHash}))};
}
describe('índice de medios de copias',()=>{
 it('resuelve entradas en orden inverso al proyecto sin perder tipos MIME',async()=>{
  const h=emptyEntries(['primero','segundo','tercero']);const r=await readBackup(pack(h));
  expect([...r.files.keys()]).toEqual(['tercero','segundo','primero']);expect(r.files.get('primero')?.type).toBe('image/test-0');expect(r.files.get('tercero')?.type).toBe('image/test-2');
 });
 it.each(['','__proto__','constructor','toString','hasOwnProperty','0','01','😃','comillas"y\\barra','espacio y acento á'])('admite el identificador literal %s',async id=>{
  const h=emptyEntries([id]);const r=await readBackup(pack(h));expect(r.files.has(id)).toBe(true);expect(r.files.get(id)?.type).toBe('image/test-0');
 });
 it('conserva bytes y MIME cuando el orden de entradas y medios es inverso',async()=>{
  const h=emptyEntries(['a','b']);h.entries=[{id:'b',size:2,sha256:await digest('BB')},{id:'a',size:1,sha256:await digest('A')}];
  const r=await readBackup(pack(h,['BB','A']));expect(await r.files.get('b')?.text()).toBe('BB');expect(r.files.get('b')?.type).toBe('image/test-1');expect(await r.files.get('a')?.text()).toBe('A');
 });
 it('rechaza la repetición de una entrada aunque coincida la cantidad',async()=>{const h=emptyEntries(['a','b']);h.entries[1].id='b';await expect(readBackup(pack(h))).rejects.toThrow('índice');});
 it.each(['ajeno','A','__proto__','constructor',''])('rechaza un identificador no declarado %s',async id=>{const h=emptyEntries(['a']);h.entries[0].id=id;await expect(readBackup(pack(h))).rejects.toThrow('índice');});
 it.each([-1,1.5,Number.MAX_SAFE_INTEGER+1])('rechaza tamaño inválido %s',async size=>{const h=emptyEntries(['a']);h.entries[0].size=size;await expect(readBackup(pack(h))).rejects.toThrow('índice');});
 it('rechaza un tamaño fraccional aunque haya suficientes bytes',async()=>{const h=emptyEntries(['a']);h.entries[0].size=1.5;await expect(readBackup(pack(h,['xx']))).rejects.toThrow('índice');});
 it('rechaza un recurso truncado',async()=>{const h=emptyEntries(['a']);h.entries[0].size=1;await expect(readBackup(pack(h))).rejects.toThrow('índice');});
 it('rechaza un medio alterado',async()=>{const h=emptyEntries(['a']);h.entries[0].size=1;await expect(readBackup(pack(h,['x']))).rejects.toThrow('dañado');});
 it('rechaza bytes extra incluso con entradas válidas',async()=>{const h=emptyEntries(['a']);await expect(readBackup(pack(h,['x']))).rejects.toThrow('adicionales');});
 it('recupera muchos recursos sin depender del orden del manifiesto',async()=>{
  const h=emptyEntries(Array.from({length:2000},(_,i)=>`asset-${i}`));const r=await readBackup(pack(h));expect(r.files.size).toBe(2000);expect(r.files.get('asset-0')?.type).toBe('image/test-0');expect(r.files.get('asset-1999')?.type).toBe('image/test-1999');
 });
});
