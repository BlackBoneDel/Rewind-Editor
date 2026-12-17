// Mutaciones aisladas: conserva intactos los archivos del proyecto.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['horizontal centrado fijo','media-fit.ts','sx=(sourceWidth-sw)*cropX/100','sx=(sourceWidth-sw)/2'],
 ['vertical centrado fijo','media-fit.ts','sy=(sourceHeight-sh)*cropY/100','sy=(sourceHeight-sh)/2'],
 ['horizontal invertido','media-fit.ts','*cropX/100','*(100-cropX)/100'],
 ['vertical invertido','media-fit.ts','*cropY/100','*(100-cropY)/100'],
 ['sin validar mínimo','project.ts','v>=0&&v<=100','v<=100'],
 ['sin validar máximo','project.ts','v>=0&&v<=100','v>=0'],
 ['permite tipo no visual','project.ts',"((c.kind==='video'||c.kind==='image')&&isFiniteNumber(v)","(true&&isFiniteNumber(v)"],
 ['sin bloqueo','media-fit.ts',"project.tracks.find(t=>t.id===clip.trackId)?.locked||(clip[axis]", "false||(clip[axis]"],
 ['sin comparar valor anterior','media-fit.ts',"(clip[axis]??50)===value",'false'],
 ['restablecer a 50','media-fit.ts','delete next[axis]','next[axis]=value'],
 ['no conservar posición','media-fit.ts',"if(fit==='cover')return {...c,fit};","if(fit==='cover')return {...c,fit,cropX:undefined};"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-crop-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/crop-position.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==11||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,file,before,after] of changes){const target=join(dir,'src/core',file),source=readFileSync(target,'utf8');if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
