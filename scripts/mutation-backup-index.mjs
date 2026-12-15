// Mutaciones aisladas sobre la restauración e indexación de medios.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['clave del índice','[asset.id,asset]','[asset.name,asset]'],
 ['valor del índice','[asset.id,asset]','[asset.id,{...asset,mime:"image/mutated"}]'],
 ['entrada duplicada','files.has(entry.id) || !assetsById.has(entry.id)','!assetsById.has(entry.id)'],
 ['entrada declarada','!assetsById.has(entry.id)','false'],
 ['buscar medio correcto','assetsById.get(entry.id)!','h.project.assets[0]'],
 ['tipo del medio','pos+entry.size,asset.mime','pos+entry.size,"application/octet-stream"'],
 ['tamaño entero','!Number.isSafeInteger(entry.size)','false'],
 ['tamaño no negativo','entry.size<0','entry.size>=0'],
 ['tamaño disponible','entry.size>blob.size-pos','entry.size<blob.size-pos'],
 ['verificar integridad','await digest(file)!==entry.sha256','false'],
 ['avanzar posición','pos+=entry.size','pos-=entry.size'],
 ['rechazar bytes extra','pos!==blob.size','pos===blob.size'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-backup-index-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/lib/backup.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/backup-index.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==26||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
