import { describe, expect, it } from 'vitest';
import { demoProject, projectValid } from '../core/project';
import { createBackup, readBackup, rekeyBackup, MAX_BACKUP_BYTES } from './backup';

describe('copias autocontenidas',()=>{
  it('conserva el proyecto, los bytes y el tipo de medio',async()=>{
    const p=demoProject(),files=new Map([['demo-coast',new Blob(['imagen'],{type:'image/jpeg'})]]);
    const backup=await createBackup(p,files);const restored=await readBackup(backup);
    expect(restored.project).toEqual(p);expect(await restored.files.get('demo-coast')!.text()).toBe('imagen');expect(restored.files.get('demo-coast')?.type).toBe('image/jpeg');
  });
  it('no crea una copia incompleta',async()=>{await expect(createBackup(demoProject(),new Map())).rejects.toThrow('falta el archivo');});
  it('acepta un proyecto vacío',async()=>{const p=demoProject();p.assets=[];p.clips=[];expect((await readBackup(await createBackup(p,new Map()))).files.size).toBe(0);});
  it('detecta truncamiento y bytes adicionales',async()=>{
    const p=demoProject(),backup=await createBackup(p,new Map([['demo-coast',new Blob(['imagen'])]]));
    await expect(readBackup(backup.slice(0,backup.size-1))).rejects.toThrow();await expect(readBackup(new Blob([backup,'x']))).rejects.toThrow('adicionales');
  });
  it('detecta corrupción del medio mediante SHA-256',async()=>{
    const p=demoProject(),backup=await createBackup(p,new Map([['demo-coast',new Blob(['imagen'])]]));
    await expect(readBackup(new Blob([backup.slice(0,backup.size-1),'X']))).rejects.toThrow('dañado');
  });
  it('rechaza firmas y cabeceras incorrectas',async()=>{
    await expect(readBackup(new Blob(['no es una copia']))).rejects.toThrow();
    await expect(readBackup(new Blob(['REWIND1\n','abcd']))).rejects.toThrow();
  });
  it('rechaza archivos de tamaño superior al límite antes de leer',async()=>{
    const fake={size:MAX_BACKUP_BYTES+1} as Blob;await expect(readBackup(fake)).rejects.toThrow('demasiado grande');
  });
  it('restaura con IDs nuevos sin alterar el proyecto original',async()=>{
    const p=demoProject(),files=new Map([['demo-coast',new Blob(['abc'])]]),result=rekeyBackup(p,files,()=> 'nuevo');
    expect(p.assets[0].id).toBe('demo-coast');expect(result.project.assets[0]).toMatchObject({id:'nuevo',demo:false});expect(result.project.clips[0].assetId).toBe('nuevo');expect(result.files.has('nuevo')).toBe(true);expect(projectValid(result.project)).toBe(true);
  });
  it('rechaza recursos ausentes al reasignar',()=>{expect(()=>rekeyBackup(demoProject(),new Map(),()=> 'nuevo')).toThrow('falta');});
});

it('restaura referencias con identificador antiguo vacío',async()=>{
  const p=demoProject();p.assets[0].id='';p.clips[0].assetId='';expect(projectValid(p)).toBe(true);
  const parsed=await readBackup(await createBackup(p,new Map([['',new Blob(['x'])]])));
  const result=rekeyBackup(parsed.project,parsed.files,()=> 'nuevo');
  expect(result.project.clips[0].assetId).toBe('nuevo');expect(projectValid(result.project)).toBe(true);expect(await result.files.get('nuevo')?.text()).toBe('x');
});
it('rechaza un identificador nuevo vacío',()=>{expect(()=>rekeyBackup(demoProject(),new Map([['demo-coast',new Blob(['x'])]]),()=> '')).toThrow('inválido');});
it('rechaza IDs que coinciden con el proyecto original o el actual',()=>{
  const p=demoProject(),files=new Map([['demo-coast',new Blob(['x'])]]);
  expect(()=>rekeyBackup(p,files,()=> 'demo-coast')).toThrow('duplicado');
  expect(()=>rekeyBackup(p,files,()=> 'actual',new Set(['actual']))).toThrow('duplicado');
});

async function changeManifest(mutate:(header:any)=>void):Promise<Blob>{
  const backup=await createBackup(demoProject(),new Map([['demo-coast',new Blob(['imagen'])]]));
  const bytes=new Uint8Array(await backup.arrayBuffer()),size=new DataView(bytes.buffer).getUint32(8,true),header=JSON.parse(new TextDecoder().decode(bytes.slice(12,12+size)));
  mutate(header);const data=new TextEncoder().encode(JSON.stringify(header)),length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,data.length,true);
  return new Blob([bytes.slice(0,8),length,data,bytes.slice(12+size)]);
}
describe('manifiestos dañados',()=>{
  it('rechaza versión y proyecto no válidos',async()=>{
    await expect(readBackup(await changeManifest(h=>{h.version=2;}))).rejects.toThrow('manifiesto');
    await expect(readBackup(await changeManifest(h=>{h.project.version=2;}))).rejects.toThrow('manifiesto');
  });
  it('rechaza referencias, tamaños o huellas inválidas',async()=>{
    for(const mutate of [(h:any)=>{h.entries[0].id='otro';},(h:any)=>{h.entries[0].size=-1;},(h:any)=>{h.entries[0].size=1.5;},(h:any)=>{h.entries[0].sha256='invalido';},(h:any)=>{h.entries[0]=null;}]){
      await expect(readBackup(await changeManifest(mutate))).rejects.toThrow('índice');
    }
  });
  it('rechaza entradas repetidas aun cuando el manifiesto declara dos medios',async()=>{
    const p=demoProject();p.assets.push({...p.assets[0],id:'otro'});
    const backup=await createBackup(p,new Map([['demo-coast',new Blob(['a'])],['otro',new Blob(['b'])]]));const raw=new Uint8Array(await backup.arrayBuffer()),size=new DataView(raw.buffer).getUint32(8,true),h=JSON.parse(new TextDecoder().decode(raw.slice(12,12+size)));h.entries[1].id=h.entries[0].id;
    const header=new TextEncoder().encode(JSON.stringify(h)),length=new Uint8Array(4);new DataView(length.buffer).setUint32(0,header.length,true);
    await expect(readBackup(new Blob([raw.slice(0,8),length,header,raw.slice(12+size)]))).rejects.toThrow('índice');
  });
});

it('verifica el límite total antes de empaquetar el medio',async()=>{
  const fake={size:MAX_BACKUP_BYTES+1} as Blob;
  await expect(createBackup(demoProject(),new Map([['demo-coast',fake]]))).rejects.toThrow('256 MiB');
});
it('cuenta también la cabecera al verificar el límite total',async()=>{
  const fake={size:MAX_BACKUP_BYTES,arrayBuffer:async()=>new ArrayBuffer(0)} as Blob;
  await expect(createBackup(demoProject(),new Map([['demo-coast',fake]]))).rejects.toThrow('256 MiB');
});
it('rechaza una cabecera que declara más bytes de los disponibles',async()=>{
  const bytes=new Uint8Array(13);bytes.set(new TextEncoder().encode('REWIND1\n'));new DataView(bytes.buffer).setUint32(8,200,true);
  await expect(readBackup(new Blob([bytes]))).rejects.toThrow('cabecera');
});
it('conserva el orden individual al empaquetar y reasignar los medios',async()=>{
  const p=demoProject();p.layerOrder=['demo-title','demo-clip','eliminado'];const files=new Map([['demo-coast',new Blob(['imagen'])]]);
  const restored=await readBackup(await createBackup(p,files));const rekeyed=rekeyBackup(restored.project,restored.files,()=> 'medio-nuevo');
  expect(rekeyed.project.layerOrder).toEqual(p.layerOrder);expect(projectValid(rekeyed.project)).toBe(true);expect(rekeyed.project.clips[0].assetId).toBe('medio-nuevo');
});

it('conserva curvas de opacidad y volumen al restaurar una copia completa',async()=>{const p=demoProject();p.clips[0].keyframes={opacity:[{at:0,value:0,easing:'ease-in'},{at:1,value:1}]};p.assets.push({id:'sound',name:'tono.wav',kind:'audio',duration:2,mime:'audio/wav',size:4});p.clips.push({id:'sound-clip',assetId:'sound',kind:'audio',trackId:'audio-1',start:0,duration:2,offset:0,name:'tono',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1,keyframes:{volume:[{at:0,value:0,easing:'ease-in-out'},{at:2,value:1}]}});const files=new Map([['demo-coast',new Blob(['imagen'])],['sound',new Blob(['tono'])]]);const result=await readBackup(await createBackup(p,files));expect(result.project).toEqual(p);let id=0;const restored=rekeyBackup(result.project,result.files,()=>`nuevo-${++id}`);expect(restored.project.clips.find(c=>c.kind==='image')?.keyframes?.opacity?.[0].easing).toBe('ease-in');expect(restored.project.clips.find(c=>c.kind==='audio')?.keyframes?.volume?.[0].easing).toBe('ease-in-out');expect(projectValid(restored.project)).toBe(true);});
it('conserva el ajuste de medio al guardar y restaurar una copia completa',async()=>{const p=demoProject();p.clips[0].fit='cover';const backup=await createBackup(p,new Map([['demo-coast',new Blob(['imagen'])]]));const result=await readBackup(backup);const restored=rekeyBackup(result.project,result.files,()=> 'nuevo');expect(restored.project.clips[0].fit).toBe('cover');expect(projectValid(restored.project)).toBe(true);});
it('conserva la posición de encuadre en una copia completa',async()=>{const p=demoProject();p.clips[0].fit='cover';p.clips[0].cropX=0;p.clips[0].cropY=100;const result=await readBackup(await createBackup(p,new Map([['demo-coast',new Blob(['imagen'])]])));const restored=rekeyBackup(result.project,result.files,()=> 'nuevo');expect(restored.project.clips[0]).toMatchObject({fit:'cover',cropX:0,cropY:100});expect(projectValid(restored.project)).toBe(true);});
