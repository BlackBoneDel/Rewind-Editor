// Mutaciones aisladas del empuje; no modifica el árbol de trabajo.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['candidato','if(!candidate||!upper||!lower||','if(!upper||!lower||'],
 ['dirección','!COVER_DIRECTIONS.some(item=>item.id===direction)','false'],
 ['pista inferior bloqueada','lowerTrack.locked','false'],
 ['posición horizontal','clip.x===0','true'],['posición vertical','clip.y===0','true'],['escala','clip.scale===1','true'],['rotación','clip.rotation===0','true'],
 ['claves existentes',"(['x','y','scale','rotation'] as const).every(prop=>!clip.keyframes?.[prop]?.length)",'true'],
 ['eje',"direction==='left'||direction==='right'?'x':'y'","direction==='left'||direction==='right'?'y':'x'"],
 ['signo',"direction==='left'||direction==='up'?-1:1","direction==='left'||direction==='up'?1:-1"],
 ['duración','Math.min(seconds,candidate.duration)','seconds'],
 ['offset superior','atUpper=upper.offset','atUpper=0'],['offset inferior','atLower=lower.offset+(upper.start-lower.start)','atLower=upper.offset'],
 ['inicio superior','value:sign*size','value:0'],['final inferior','value:-sign*size','value:0'],
 ['guardar inferior','clip.id===definition.lowerId?definition.lowerKeys:null','clip.id===definition.lowerId?null:null'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-push-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/push.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 const run=label=>{const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/push.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};};
 const base=run('base');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==12||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const detected=results.filter(x=>x.outcome==='killed').length;console.log(`Detectadas ${detected}/${changes.length}.`);if(detected!==changes.length)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
