// Mutaciones independientes de la validación de medios binarios en una copia temporal.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['formato',"data.format !== 'rewind-binary-asset-v1'",'false'],
 ['tipo',"typeof data.type !== 'string'",'false'],
 ['entero seguro','!Number.isSafeInteger(data.size)','false'],
 ['tamaño positivo','data.size! < 0','false'],
 ['límite','data.size! > BINARY_ASSET_LIMIT','false'],
 ['matriz','!Array.isArray(data.chunks)','false'],
 ['número de fragmentos','data.chunks.length !== Math.ceil(data.size! / BINARY_CHUNK_SIZE)','false'],
 ['tipo de fragmento','!(chunk instanceof ArrayBuffer)','false'],
 ['longitud de fragmento','chunk.byteLength !== Math.min(BINARY_CHUNK_SIZE, data.size! - index * BINARY_CHUNK_SIZE)','false'],
 ['revisar último fragmento','index < data.chunks.length; index++','index < data.chunks.length - 1; index++'],
 ['revisar primer fragmento','let index = 0; index < data.chunks.length','let index = 1; index < data.chunks.length'],
 ['no omitir huecos','for (let index = 0; index < data.chunks.length; index++) {','for (const index of Object.keys(data.chunks).map(Number)) {'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-binary-mut-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/lib/storage.ts'),original=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/storage.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('base');if(base.child.status!==0||!base.report?.success||base.report.numPendingTests)throw Error('Falló la línea base');
 for(const [name,before,after] of changes){if(original.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,original.replace(before,after));let result;try{result=run(`m${results.length}`);}finally{writeFileSync(target,original);}
  const {child,report}=result,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(r=>r.outcome==='killed').length,survived:results.filter(r=>r.outcome==='survived').length,invalid:results.filter(r=>r.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(counts);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
