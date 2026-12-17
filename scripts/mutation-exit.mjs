// Campaña aislada: no modifica los archivos del proyecto.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['rechazar audio',"clip.kind==='audio'","false"],
 ['pista bloqueada','track.locked','false'],
 ['validar efecto','!EXIT_EFFECTS.some(item=>item.id===effect)','false'],
 ['duración positiva','seconds<=0','seconds<0'],
 ['duración limitada','Math.min(seconds,clip.duration)','seconds'],
 ['sin sobrescribir claves','if(clip.keyframes?.[property]?.length)return null;','if(false)return null;'],
 ['selección de opacidad',"effect==='fade'?'opacity'","effect==='fade'?'x'"],
 ['selección de escala',"effect==='zoom'?'scale'","effect==='zoom'?'x'"],
 ['offset de salida','last=clip.offset+clip.duration','last=clip.duration'],
 ['cero de salida',"if(effect==='fade')end=0;","if(effect==='fade')end=1;"],
 ['escala final','end=start*.5','end=start*.75'],
 ['signo de desplazamiento',"effect==='left'||effect==='up'?-distance:distance","effect==='left'||effect==='up'?distance:-distance"],
 ['validar distancia mínima','distance<=0','distance<0'],
 ['validar distancia máxima','distance>10000','distance>10001'],
 ['mantener valor inicial','{at:first,value:start}','{at:first,value:end}'],
 ['conservar otras claves','...c.keyframes,[definition.property]','[definition.property]'],
 ['editar solo selección','c.id===id?{...c,keyframes:','true?{...c,keyframes:'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-exit-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/exit.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/exit.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==17||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
