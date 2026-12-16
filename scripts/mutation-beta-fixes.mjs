// Mutaciones independientes en copias temporales; no modifica el repositorio.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['rechazar pista ausente','track-order.ts','index<0','index<=0'],
 ['respetar bloqueo','track-order.ts','project.tracks[index].locked','!project.tracks[index].locked'],
 ['capa al frente','track-order.ts',"move==='front'?0","move==='front'?project.tracks.length-1"],
 ['capa al fondo','track-order.ts',"move==='back'?project.tracks.length-1","move==='back'?0"],
 ['avanzar capa','track-order.ts','Math.max(0,index-1)','Math.max(0,index-2)'],
 ['retroceder capa','track-order.ts','Math.min(project.tracks.length-1,index+1)','Math.min(project.tracks.length-1,index+2)'],
 ['evitar historial vacío','track-order.ts','if(destination===index)return project;','if(false)return project;'],
 ['no mutar lista','track-order.ts','project.tracks.slice()','project.tracks'],
 ['insertar en destino','track-order.ts','tracks.splice(destination,0,track)','tracks.splice(index,0,track)'],
 ['duración del fundido','animation.ts','fade=Math.min(seconds,clip.duration/2)','fade=Math.min(1,clip.duration/2)'],
 ['rechazar duraciones negativas','animation.ts','seconds<=0','seconds<0'],
 ['límite del fundido','animation.ts','fade=Math.min(seconds,clip.duration/2)','fade=seconds'],
 ['escala mínima','ruler.ts','MIN_ZOOM=0.05','MIN_ZOOM=1'],
 ['escala máxima','ruler.ts','MAX_ZOOM=300','MAX_ZOOM=140'],
 ['horas en la regla','ruler.ts','showHours||hours>0','false'],
 ['mostrar milisegundos','ruler.ts','step<1?','step<0?'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-beta-fixes-mut-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/track-order.test.ts','src/core/ruler.test.ts','src/core/fades.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const baseline=run('baseline');if(baseline.child.status!==0||!baseline.report?.success||baseline.report.numPendingTests!==0)throw Error('Falló la línea base.');
 for(const [name,file,before,after] of changes){const target=join(dir,'src/core',file),source=readFileSync(target,'utf8');if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===baseline.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(r=>r.outcome==='killed').length,survived:results.filter(r=>r.outcome==='survived').length,invalid:results.filter(r=>r.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:baseline.report.numTotalTests,counts,results},null,2)+'\n');console.log(counts);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
