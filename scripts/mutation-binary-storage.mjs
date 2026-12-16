// Mutaciones aisladas de la alternativa binaria de IndexedDB.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['no limitar tamaño', 'file.size > BINARY_ASSET_LIMIT', 'false'],
 ['no fragmentar', 'at += BINARY_CHUNK_SIZE', 'at += BINARY_CHUNK_SIZE * 2'],
 ['no conservar tipo', "type: file.type, size: file.size", "type: '', size: file.size"],
 ['no guardar datos', 'chunks.push(await file.slice(at, at + BINARY_CHUNK_SIZE).arrayBuffer())', 'chunks.push(new ArrayBuffer(0))'],
 ['invertir detección de error', 'if (!blobCloneUnsupported(error)) throw error;', 'if (blobCloneUnsupported(error)) throw error;'],
 ['reintentar todos los errores', 'if (!blobCloneUnsupported(error)) throw error;', ''],
 ['omitir tamaño de fragmentos', 'chunk.byteLength !== Math.min(BINARY_CHUNK_SIZE, data.size! - index * BINARY_CHUNK_SIZE)', 'false'],
 ['negar medio vacío', 'if (value === undefined) return undefined;', 'if (value === undefined) throw new Error("ausente");'],
 ['rehusar todos los medios binarios', "data.format !== 'rewind-binary-asset-v1'", "data.format === 'rewind-binary-asset-v1'"],
 ['alterar tipo recuperado', 'new Blob(data.chunks, { type: data.type })', "new Blob(data.chunks, { type: '' })"],
 ['sobrescribir en alternativa', "s=>s.add(binary,id)", "s=>s.put(binary,id)"],
 ['no rechazar cuenta de fragmentos', 'data.chunks.length !== Math.ceil(data.size! / BINARY_CHUNK_SIZE)', 'false'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-binary-mut-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const file=join(dir,'src/lib/storage.ts'),source=readFileSync(file,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(name){const reportFile=join(dir,`${name}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/storage.test.ts','--root',dir,'--reporter=json',`--outputFile=${reportFile}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(reportFile,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numPendingTests!==0)throw Error('Falló la línea base');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(file,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(file,source);}
 const complete=r.report?.numTotalTests===base.report.numTotalTests&&r.report.numPendingTests===0&&r.report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=r.child.error||r.child.signal||!complete?'invalid':r.report.numFailedTests>0&&r.child.status!==0?'killed':r.report.success&&r.child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
