// Mutaciones aisladas: nunca se modifica el árbol de trabajo.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['clip superior sin claves',"upper.keyframes?.opacity?.length","false"],
 ['pista superior bloqueada',"project.tracks[upperIndex].locked || project.tracks[upperIndex].hidden","project.tracks[upperIndex].hidden"],
 ['pista superior visible',"project.tracks[upperIndex].locked || project.tracks[upperIndex].hidden","project.tracks[upperIndex].locked"],
 ['orden visual','(rank.get(c.id)??Infinity)<upperRank && !project.tracks[index].hidden','(rank.get(c.id)??Infinity)>upperRank && !project.tracks[index].hidden'],
 ['pista inferior visible','(rank.get(c.id)??Infinity)<upperRank && !project.tracks[index].hidden','(rank.get(c.id)??Infinity)<upperRank'],
 ['termina después del inicio','end>upper.start && end<upperEnd','end>=upper.start && end<upperEnd'],
 ['superior continúa','end>upper.start && end<upperEnd','end>upper.start && end<=upperEnd'],
 ['inicio inferior','c.start<=upper.start && end>upper.start','c.start>=upper.start && end>upper.start'],
 ['un candidato','candidates.length!==1','candidates.length<1'],
 ['claves inferiores','c.keyframes?.opacity?.length','false'],
 ['opacidad inferior','c.opacity!==1','c.opacity===2'],
 ['opacidad superior','upper.opacity!==1','upper.opacity===2'],
 ['tercer clip','if(project.clips.some(c=>{','if(false && project.clips.some(c=>{'],
 ['inicio transparente','{at:c.offset,value:0}','{at:c.offset,value:1}'],
 ['final opaco','{at:end,value:1}','{at:end,value:0}'],
 ['duración de cruce','seconds===undefined?candidate.duration:Math.min(seconds,candidate.duration)','seconds===undefined?candidate.duration/2:Math.min(seconds,candidate.duration)'],
 ['límite configurable','Math.min(seconds,candidate.duration)','seconds'],
 ['conservar otras claves','...c.keyframes,opacity:', 'opacity:'],
 ['no editar inferiores',"c.id===id?{...c,keyframes:","true?{...c,keyframes:"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-transitions-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/core/transitions.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/transitions.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==31||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
