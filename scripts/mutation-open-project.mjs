// Mutaciones independientes en copia temporal; no modifica el código fuente del proyecto.
import { cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const changes=[
 ['referencia antigua vacía en JSON','open-project.ts','c.assetId!==undefined && replacements.has(c.assetId)','c.assetId && replacements.has(c.assetId)'],
 ['referencia antigua vacía en copia','backup.ts','c.assetId!==undefined && ids.has(c.assetId)','c.assetId && ids.has(c.assetId)'],
 ['identificador nuevo no vacío en copia','backup.ts',"typeof id!=='string'||!id||reserved.has(id)","typeof id!=='string'||reserved.has(id)"],
 ['comparar huella','open-project.ts','await fingerprint(candidate)===asset.sha256','true'],
 ['requiere huella','open-project.ts','!asset.unlinked && asset.sha256','!asset.unlinked'],
 ['respetar desvinculación','open-project.ts','!asset.unlinked && asset.sha256','asset.sha256'],
 ['verificar tipo de ejemplo','open-project.ts','asset.demo && !asset.unlinked','!asset.unlinked'],
 ['no reutilizar id existente','open-project.ts','reserved.has(id) || await load(id)','false'],
 ['no reutilizar id persistente','open-project.ts','|| await load(id)',''],
 ['exigir id nuevo no vacío','open-project.ts','!id || reserved.has(id)','reserved.has(id)'],
 ['marcar desvinculado','open-project.ts','id,unlinked:true','id,unlinked:false'],
 ['actualizar referencias de clips','open-project.ts','assetId:replacements.get(c.assetId)!','assetId:c.assetId'],
 ['recursos sin huella no quedan en caché','open-project.ts','if(blob){assets.push(asset);loaded.set(asset.id,blob);continue;}','if(blob || !asset.sha256){assets.push(asset);loaded.set(asset.id,blob!);continue;}'],
 ['rechazar sobrescritura persistente','storage.ts',"if(await loadAsset(id))throw new Error('No se pudo asignar un identificador seguro al archivo: ya existe.');",''],
 ['serializar escrituras','storage.ts','previous.catch(()=>{}).then(async()=>{','Promise.resolve().then(async()=>{'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-open-mut-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const reportFile=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/open-project.test.ts','src/lib/storage.test.ts','src/lib/backup.test.ts','--root',dir,'--reporter=json',`--outputFile=${reportFile}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(reportFile,'utf8'));}catch{}return {child,report};}
 const base=run('base');if(base.child.status!==0||!base.report?.success||base.report.numPendingTests!==0)throw Error('Falló la línea base');
 for(const [name,file,before,after] of changes){
  const path=join(dir,'src/lib',file),source=readFileSync(path,'utf8');if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);
  writeFileSync(path,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(path,source);}
  const complete=r.report?.numTotalTests===base.report.numTotalTests&&r.report.numPendingTests===0&&r.report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=r.child.error||r.child.signal||!complete?'invalid':r.report.numFailedTests>0&&r.child.status!==0?'killed':r.report.success&&r.child.status===0?'survived':'invalid';
  results.push({name,outcome,failed:r.report?.numFailedTests??null});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({description:'Mutaciones focalizadas, en copias aisladas',baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');
 if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
