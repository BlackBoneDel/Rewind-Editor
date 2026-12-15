// Cambios independientes en almacenamiento: pruebas aisladas, no se modifica src/.
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const mutations=[
 ['validar proyecto','if (!projectValid(project))','if (projectValid(project))'],
 ['congelar estado antes de esperar','const snapshot = structuredClone(project)','const snapshot = project'],
 ['detectar estado anterior','if (old !== undefined)','if (old === undefined)'],
 ['no sustituir estado inválido','if (!projectValid(old))','if (projectValid(old))'],
 ['comparar contenido','JSON.stringify(old) === serialized','JSON.stringify(old) !== serialized'],
 ['comparar todo el proyecto','JSON.stringify(old) === serialized','JSON.stringify(old.name) === JSON.stringify(project.name)'],
 ['conservar versión anterior','store.put(old, PREVIOUS)','store.put(project, PREVIOUS)'],
 ['conservar versión previa en su clave','store.put(old, PREVIOUS)','store.put(old, CURRENT)'],
 ['guardar estado actual','store.put(snapshot, CURRENT)','store.put(snapshot, PREVIOUS)'],
 ['validar recuperación','if (!projectValid(saved))','if (projectValid(saved))'],
 ['leer versión anterior','const previous = store.get(PREVIOUS)','const previous = store.get(CURRENT)'],
 ['detectar estado que se archiva','if (current.result !== undefined)','if (current.result === undefined)'],
 ['no sobrescribir archivos de recuperación','store.add(current.result,','store.put(current.result,'],
 ['archivar valor actual','store.add(current.result,','store.add(saved,'],
 ['recuperar valor anterior','store.put(saved, CURRENT)','store.put(current.result, CURRENT)'],
 ['recuperar en clave actual','store.put(saved, CURRENT)','store.put(saved, PREVIOUS)'],
 ['transacción al leer medios',"perform<Blob|undefined>('assets','readonly'","perform<Blob|undefined>('assets','readwrite'"],
 ['eliminar medios',"s=>s.delete(id)","s=>s.get(id)"],
 ['detectar error de cuota',"error.name==='QuotaExceededError'","error.name!=='QuotaExceededError'"],
 ['describir errores genéricos',"error instanceof Error ? error.message","error instanceof Error ? 'fallo'"],
 ['archivar incluso sin actual',"if (current.result !== undefined)","if (true)"],
 ['no archivar sin actual',"if (current.result !== undefined)","if (false)"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-storage-mut-')),output=resolve(process.argv[2]??'mutation-storage.json');
const hash=x=>createHash('sha256').update(x).digest('hex');
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const file=join(dir,'src/lib/storage.ts'),source=readFileSync(file,'utf8'),test=readFileSync(join(dir,'src/lib/storage.test.ts'),'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(name){const reportFile=join(dir,`${name}.json`);const child=spawnSync(process.execPath,[runner,'run','src/lib/storage.test.ts','--root',dir,'--reporter=json',`--outputFile=${reportFile}`],{cwd:dir,encoding:'utf8',timeout:12000});let report;try{report=JSON.parse(readFileSync(reportFile,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numPendingTests!==0||base.report.numTotalTests<=0)throw Error('Falló la línea base.');
 const expected=base.report.numTotalTests,results=[];
 for(const [name,before,after] of mutations){
  if(source.split(before).length!==2)throw Error(`La mutación ${name} no coincide exactamente una vez.`);
  writeFileSync(file,source.replace(before,after));let r;try{r=run(`mut-${results.length+1}`);}finally{writeFileSync(file,source);}
  const complete=r.report?.numTotalTests===expected&&r.report.numPendingTests===0&&r.report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=r.child.error||r.child.signal||!complete?'invalid':r.report.numFailedTests>0&&r.child.status!==0?'killed':r.report.success&&r.child.status===0?'survived':'invalid';
  results.push({id:results.length+1,name,before,after,outcome,failedTests:r.report?.numFailedTests??null,...(outcome==='invalid'?{diagnostics:(r.child.stderr||r.child.stdout||'').slice(-3000),error:r.child.error?.message}: {})});console.log(`${results.length}/${mutations.length} ${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 writeFileSync(output,JSON.stringify({description:'Mutaciones manuales independientes de storage.ts; solo pruebas focalizadas con fake-indexeddb.',node:process.version,baselineTests:expected,sourceSha256:hash(source),testSha256:hash(test),counts,results},null,2)+'\n');
 console.log(`Detectadas: ${counts.killed}; supervivientes: ${counts.survived}; inválidas: ${counts.invalid}. Informe: ${output}`);if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
