// Mutaciones independientes sobre navegación entre cortes en copia aislada.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['bordes iniciales y finales','[clip.start,clipEnd(clip)]','[clip.start]'],
 ['bordes finales e iniciales','[clip.start,clipEnd(clip)]','[clipEnd(clip)]'],
 ['dirección de exclusión','direction===1 ? edge<=time+EPSILON : edge>=time-EPSILON','direction===-1 ? edge<=time+EPSILON : edge>=time-EPSILON'],
 ['borde siguiente','edge<=time+EPSILON','edge>=time+EPSILON'],
 ['borde anterior','edge>=time-EPSILON','edge<=time-EPSILON'],
 ['tolerancia siguiente','edge<=time+EPSILON','edge<=time-EPSILON'],
 ['tolerancia anterior','edge>=time-EPSILON','edge>=time+EPSILON'],
 ['dirección de búsqueda','direction===1 ? edge<best : edge>best','direction===-1 ? edge<best : edge>best'],
 ['borde siguiente más cercano','edge<best : edge>best','edge>best : edge>best'],
 ['borde anterior más cercano','edge<best : edge>best','edge<best : edge<best'],
 ['primer candidato','!found || (direction===1 ? edge<best : edge>best)','found && (direction===1 ? edge<best : edge>best)'],
 ['posición inicial','let best=time, found=false','let best=0, found=false'],
 ['resultado','return best;\n}\n/** Magnet','return time;\n}\n/** Magnet'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-adjacent-mut-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/core/timeline.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/adjacent-edit.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==27||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
