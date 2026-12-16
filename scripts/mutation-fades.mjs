// Mutaciones aisladas del fundido de opacidad.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['ignorar pista bloqueada',"clip.kind==='audio' || project.tracks.find(t=>t.id===clip.trackId)?.locked || clip.keyframes?.opacity?.length","clip.kind==='audio' || clip.keyframes?.opacity?.length"],
 ['admitir audio',"clip.kind==='audio' || project.tracks.find(t=>t.id===clip.trackId)?.locked","false || project.tracks.find(t=>t.id===clip.trackId)?.locked"],
 ['sobrescribir claves existentes',"|| clip.keyframes?.opacity?.length)return project;",")return project;"],
 ['offset',"const first=clip.offset,last=clip.offset+clip.duration","const first=0,last=clip.offset+clip.duration"],
 ['fin',"last=clip.offset+clip.duration","last=clip.duration"],
 ['duración de fundido',"Math.min(seconds,clip.duration/2)","Math.min(seconds*2,clip.duration/2)"],
 ['mitad de clip corto',"Math.min(seconds,clip.duration/2)","Math.min(seconds,clip.duration/3)"],
 ['opacidad inicial',"[{at:first,value:0},{at:left,value:clip.opacity}]","[{at:first,value:1},{at:left,value:clip.opacity}]"],
 ['opacidad máxima',"{at:left,value:clip.opacity}","{at:left,value:1}"],
 ['meseta',"if(right>left)keys.push({at:right,value:clip.opacity});","if(false)keys.push({at:right,value:clip.opacity});"],
 ['meseta de clips cortos',"right=seconds>=clip.duration/2?left:last-fade","right=clip.duration<=2?left:last-fade"],
 ['opacidad final',"keys.push({at:last,value:0});","keys.push({at:last,value:1});"],
 ['conservar otras claves',"keyframes:{...c.keyframes,opacity:keys}","keyframes:{opacity:keys}"],
 ['editar solo selección',"c.id===id?{...c,keyframes:{...c.keyframes,opacity:keys}}:c","true?{...c,keyframes:{...c.keyframes,opacity:keys}}:c"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-fades-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/core/animation.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/fades.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==37||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
