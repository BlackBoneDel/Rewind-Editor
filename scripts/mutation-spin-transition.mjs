// Campaña aislada: no modifica los archivos del proyecto.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['candidato','if(!candidate||!clip||','if(!clip||'],
 ['validar tipo','!SPIN_TRANSITIONS.some(item=>item.id===kind)','false'],
 ['duración positiva','seconds<=0','seconds<0'],
 ['duración limitada','Math.min(seconds,candidate.duration)','seconds'],
 ['claves de rotación','clip.keyframes?.rotation?.length','false'],
 ['tiempo inicial','first=clip.offset','first=0'],
 ['giro inicial',"kind==='clockwise'?-180:180","kind==='clockwise'?180:-180"],
 ['opacidad inicial','{at:first,value:0}','{at:first,value:1}'],
 ['opacidad final','{at:last,value:1}','{at:last,value:0}'],
 ['rotación final','{at:last,value:end}','{at:last,value:start}'],
 ['conservar otras claves','...c.keyframes,rotation:','rotation:'],
 ['editar solo selección','c.id===id?{...c,keyframes:','true?{...c,keyframes:'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-spin-transition-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/spin-transition.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/spin-transition.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==5||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
