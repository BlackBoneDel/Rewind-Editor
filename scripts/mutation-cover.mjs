// Ejecuta mutaciones en una copia aislada, nunca en el árbol de trabajo.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['candidato','if(!candidate||!clip||','if(!clip||'],
 ['dirección','!COVER_DIRECTIONS.some(item=>item.id===direction)','false'],
 ['duración positiva','seconds<=0','false'],
 ['eje',"direction==='left'||direction==='right'?'x':'y'","direction==='left'||direction==='right'?'y':'x'"],
 ['claves eje','clip.keyframes?.[property]?.length','false'],
 ['claves escala','clip.keyframes?.scale?.length','false'],
 ['claves rotación','clip.keyframes?.rotation?.length','false'],
 ['escala','*clip.scale;','*1;'],
 ['rotación','angle=clip.rotation*Math.PI/180','angle=0'],
 ['signo',"direction==='left'||direction==='up'?-1:1","direction==='left'||direction==='up'?1:-1"],
 ['fuera de lienzo','canvas/2+extent/2+1','canvas/2-extent/2+1'],
 ['posición final','end=clip[property]','end=0'],
 ['límite solapamiento','Math.min(seconds,candidate.duration)','seconds'],
 ['tiempo contenido','at=clip.offset','at=0'],
 ['guardar claves','[definition.property]:definition.keys','[definition.property]:[]'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-cover-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/cover.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 const run=label=>{const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/cover.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};};
 const base=run('base');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==12||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'inválida':report.numFailedTests>0&&child.status!==0?'detectada':report.success&&child.status===0?'superviviente':'inválida';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const detected=results.filter(x=>x.outcome==='detectada').length;console.log(`Detectadas ${detected}/${changes.length}.`);if(detected!==changes.length)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
