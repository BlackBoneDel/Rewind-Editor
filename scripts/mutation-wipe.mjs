// Mutaciones aisladas de validación, tiempos, geometría y operaciones de barrido.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['validar tipo','WIPE_KINDS.some(k=>k.id===w.kind)','true'],
 ['validar instante','w.at>=0','w.at>=-1'],
 ['duración positiva','w.duration>0','w.duration>=0'],
 ['orden temporal','w.at+w.duration>w.at','w.at+w.duration>=w.at'],
 ['tiempo de contenido','contentTime(clip,time)-w.at','time-w.at'],
 ['limitar progreso inferior','Math.max(0,Math.min(1,','Math.max(-1,Math.min(1,'],
 ['limitar progreso superior','Math.min(1,(contentTime','Math.min(2,(contentTime'],
 ['izquierda','x:0,y:0,width:progress,height:1','x:1-progress,y:0,width:progress,height:1'],
 ['derecha','x:1-progress,y:0,width:progress,height:1','x:0,y:0,width:progress,height:1'],
 ['abajo','x:0,y:0,width:1,height:progress','x:0,y:1-progress,width:1,height:progress'],
 ['arriba','x:0,y:1-progress,width:1,height:progress','x:0,y:0,width:1,height:progress'],
 ['css izquierda','${r.x*100}%','${(1-r.x)*100}%'],
 ['duración limitada','Math.min(seconds,candidate.duration)','seconds'],
 ['inicio del contenido','at:clip.offset','at:0'],
 ['preservar otros clips','c.id===id?{...c,wipe}:c','true?{...c,wipe}:c'],
 ['bloqueo para quitar','!clip?.wipe || !track || track.locked','!clip?.wipe || !track'],
 ['borrado de barrido','c.id===id?{...c,wipe:undefined}:c','c.id===id?{...c,wipe:c.wipe}:c'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-wipe-')),results=[];try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/wipe.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/wipe.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==39||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;}finally{rmSync(dir,{recursive:true,force:true});}
