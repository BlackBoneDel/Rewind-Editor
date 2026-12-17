// Campaña aislada, sin modificar el árbol de trabajo.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['tipo del entrante',"incoming.kind!=='audio'",'false'],
 ['pista entrante bloqueada','track.locked||','false||'],
 ['pista entrante silenciada','track.muted||','false||'],
 ['claves del entrante','incoming.keyframes?.volume?.length','false'],
 ['candidatos ambiguos','candidates.length!==1','candidates.length<1'],
 ['pista saliente bloqueada','outTrack.locked||','false||'],
 ['claves del saliente','outgoing.keyframes?.volume?.length','false'],
 ['el saliente no continúa después','outEnd>inEnd','false'],
 ['duración limitada','Math.min(seconds,outEnd-incoming.start)','seconds'],
 ['tiempo de fuente entrante','inFirst=incoming.offset','inFirst=0'],
 ['tiempo de fuente saliente','outFirst=outgoing.offset+incoming.start-outgoing.start','outFirst=outgoing.offset'],
 ['nivel inicial entrante','{at:inFirst,value:0}','{at:inFirst,value:incoming.volume}'],
 ['nivel final entrante','{at:inLast,value:incoming.volume}','{at:inLast,value:0}'],
 ['nivel inicial saliente','{at:outFirst,value:outgoing.volume}','{at:outFirst,value:0}'],
 ['nivel final saliente','{at:outLast,value:0}','{at:outLast,value:outgoing.volume}'],
 ['conservar otras propiedades','...c.keyframes,volume','volume'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-audio-crossfade-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/audio-crossfade.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/audio-crossfade.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==15||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
