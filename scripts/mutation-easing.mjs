// Mutaciones aisladas: conserva intactos los archivos del proyecto.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['entrada suave','animation.ts',"before.easing==='ease-in'?progress*progress","before.easing==='ease-in'?progress"],
 ['salida suave','animation.ts',"before.easing==='ease-out'?1-(1-progress)*(1-progress)","before.easing==='ease-out'?progress"],
 ['suave primera mitad','animation.ts','progress<.5?2*progress*progress','progress<.5?progress'],
 ['suave segunda mitad','animation.ts','1-2*(1-progress)*(1-progress)','progress'],
 ['recurso sin modo es lineal','animation.ts',':progress;\n  return before.value',':0;\n  return before.value'],
 ['modo válido','animation.ts','!EASINGS.includes(easing)','false'],
 ['pista bloqueada','animation.ts',"project.tracks.find(t=>t.id===clip.trackId)?.locked)return project;\n const key=keyAt", "false)return project;\n const key=keyAt"],
 ['la última no tiene tramo','animation.ts','index>=existing.length-1','false'],
 ['mismo modo no altera proyecto','animation.ts',"(key.easing??'linear')===easing",'false'],
 ['volver a lineal','animation.ts','delete updated.easing','updated.easing=key.easing'],
 ['conservar modo al editar valor','animation.ts','...(index<0?{}:existing[index])','...{}'],
 ['validar modo importado','project.ts',"(key.easing!==undefined && !EASINGS.includes(key.easing as Easing))",'false'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-easing-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/easing.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==12||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,file,before,after] of changes){const target=join(dir,'src/core',file),source=readFileSync(target,'utf8');if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
