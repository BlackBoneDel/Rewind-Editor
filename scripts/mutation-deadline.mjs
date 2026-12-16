// Mutaciones aisladas del límite de espera del decodificador.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['ignorar cancelación inicial', "if (signal?.aborted) return Promise.reject(new DOMException('Cancelado','AbortError'));", ''],
 ['eliminar temporizador', 'milliseconds);', 'milliseconds * 100);'],
 ['retraso no falla', "reject(new Error(`${label} tardó demasiado. Este navegador puede no admitir el formato.`))", 'resolve(undefined as T)'],
 ['no escuchar cancelación', "signal?.addEventListener('abort',abort,{once:true});", ''],
 ['no retirar escucha', "signal?.removeEventListener('abort',abort);", ''],
 ['no limpiar temporizador', 'clearTimeout(timer);', ''],
 ['no ejecutar operación', 'return operation();', 'return Promise.resolve(0 as T);'],
 ['descartar valor', 'resolve(value)', 'resolve(undefined as T)'],
 ['descartar error', 'error=>finish(()=>reject(error))', 'error=>finish(()=>resolve(undefined as T))'],
 ['no impedir operación cancelada', "if(settled)throw new DOMException('Cancelado','AbortError');", ''],
 ['ignorar error de cancelación', "const abort=()=>finish(()=>reject(new DOMException('Cancelado','AbortError')));", "const abort=()=>finish(()=>reject(new Error('Cancelado')));"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-deadline-mut-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const file=join(dir,'src/lib/deadline.ts'),source=readFileSync(file,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(name){const reportFile=join(dir,`${name}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/deadline.test.ts','--root',dir,'--reporter=json',`--outputFile=${reportFile}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(reportFile,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numPendingTests!==0)throw Error('Falló la línea base');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(file,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(file,source);}
 const complete=r.report?.numTotalTests===base.report.numTotalTests&&r.report.numPendingTests===0&&r.report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=r.child.error||r.child.signal||!complete?'invalid':r.report.numFailedTests>0&&r.child.status!==0?'killed':r.report.success&&r.child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
