import { describe, expect, it } from 'vitest';
import { demoProject } from '../core/project';
import { createBackup, MAX_BACKUP_BYTES, readBackup, rekeyBackup } from './backup';

const MAX_HEADER=4*1024*1024;
const emptyHash='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
function emptyProject(){const p=demoProject();p.assets=[];p.clips=[];return p;}
function projectWithHeaderSize(n:number){
  const p=emptyProject();p.name='';const base=new TextEncoder().encode(JSON.stringify({version:1,project:p,entries:[]})).length;
  p.name='a'.repeat(n-base);return p;
}
function encodeHeader(h:unknown, declared?:number, payload:BlobPart[]=[]){
  const bytes=new TextEncoder().encode(JSON.stringify(h)),length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,declared??bytes.length,true);
  return new Blob([new TextEncoder().encode('REWIND1\n'),length,bytes,...payload]);
}
function fakeMediaAtTotal(total:number){
  const project=demoProject();let size=total-2000;
  for(let i=0;i<8;i++){
    const header={version:1,project,entries:[{id:'demo-coast',size,sha256:emptyHash}]};
    size=total-12-new TextEncoder().encode(JSON.stringify(header)).length;
  }
  // Un objeto de prueba evita reservar 256 MiB; solo ejercita las comparaciones de tamaño.
  const file={size,arrayBuffer:async()=>new ArrayBuffer(0)} as Blob;
  return {project,files:new Map([['demo-coast',file]])};
}

describe('20 casos enfocados de seguridad y límites de copia',()=>{
  it('acepta cabecera de exactamente 4 MiB',async()=>{const p=projectWithHeaderSize(MAX_HEADER);await expect(createBackup(p,new Map())).resolves.toBeInstanceOf(Blob);});
  it('rechaza cabecera que excede 4 MiB',async()=>{await expect(createBackup(projectWithHeaderSize(MAX_HEADER+1),new Map())).rejects.toThrow('límite');});
  it('acepta límite total exacto al calcular el tamaño',async()=>{const x=fakeMediaAtTotal(MAX_BACKUP_BYTES);await expect(createBackup(x.project,x.files)).resolves.toBeInstanceOf(Blob);});
  it('rechaza límite total más un byte al calcular el tamaño',async()=>{const x=fakeMediaAtTotal(MAX_BACKUP_BYTES+1);await expect(createBackup(x.project,x.files)).rejects.toThrow('límite');});
  it('detecta un prefijo de ocho bytes como truncado',async()=>{await expect(readBackup(new Blob(['REWIND1\n']))).rejects.toThrow('truncado');});
  it('rechaza cabecera válida mayor que el máximo antes de leerla',async()=>{const p=projectWithHeaderSize(MAX_HEADER+1);await expect(readBackup(encodeHeader({version:1,project:p,entries:[]}))).rejects.toThrow('cabecera');});
  it('no lee cabecera si el tamaño declarado supera los bytes reales',async()=>{
    const b=encodeHeader({},3);let calls=0;const slice=b.slice.bind(b);b.slice=(...args)=>{calls++;return slice(...args);};
    await expect(readBackup(b)).rejects.toThrow('cabecera');expect(calls).toBe(1);
  });
  it('rechaza un archivo vacío',async()=>{await expect(readBackup(new Blob())).rejects.toThrow('truncado');});
  it('rechaza la firma ajena',async()=>{await expect(readBackup(new Blob(['OTHER123xxxxxxxx']))).rejects.toThrow('formato');});
  it('rechaza cabecera de longitud cero',async()=>{await expect(readBackup(encodeHeader({},0))).rejects.toThrow('cabecera');});
  it('rechaza JSON malformado',async()=>{const bytes=new Uint8Array([82,69,87,73,78,68,49,10,1,0,0,0,123]);await expect(readBackup(new Blob([bytes]))).rejects.toThrow('cabecera');});
  it('rechaza cabecera JSON nula',async()=>{await expect(readBackup(encodeHeader(null))).rejects.toThrow('cabecera');});
  it('rechaza versión distinta de 1',async()=>{await expect(readBackup(encodeHeader({version:2,project:emptyProject(),entries:[]}))).rejects.toThrow('manifiesto');});
  it('rechaza proyecto inválido',async()=>{await expect(readBackup(encodeHeader({version:1,project:{},entries:[]}))).rejects.toThrow('manifiesto');});
  it('rechaza la ausencia de la lista de medios',async()=>{await expect(readBackup(encodeHeader({version:1,project:emptyProject()}))).rejects.toThrow('manifiesto');});
  it('rechaza cantidad de medios inconsistente',async()=>{await expect(readBackup(encodeHeader({version:1,project:demoProject(),entries:[]}))).rejects.toThrow('manifiesto');});
  it('rechaza entradas que no pertenecen al proyecto',async()=>{await expect(readBackup(encodeHeader({version:1,project:demoProject(),entries:[{id:'otro',size:0,sha256:emptyHash}]}))).rejects.toThrow('índice');});
  it('rechaza huellas SHA malformadas',async()=>{await expect(readBackup(encodeHeader({version:1,project:demoProject(),entries:[{id:'demo-coast',size:0,sha256:'abc'}]}))).rejects.toThrow('índice');});
  it('rechaza datos adicionales en una copia vacía',async()=>{await expect(readBackup(encodeHeader({version:1,project:emptyProject(),entries:[]},undefined,['x']))).rejects.toThrow('adicionales');});
  it('rechaza restauración con identificador ya reservado',()=>{expect(()=>rekeyBackup(demoProject(),new Map([['demo-coast',new Blob(['x'])]]),()=> 'reserved',new Set(['reserved']))).toThrow('duplicado');});
});
