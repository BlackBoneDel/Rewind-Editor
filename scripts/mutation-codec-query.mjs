// Campaña aislada de consultas de códecs, sin modificar el código fuente del proyecto.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['orden de preferencia',"['vp9','vp8'] as const","['vp8','vp9'] as const"],
 ['sin alternativa VP8',"['vp9','vp8'] as const","['vp9'] as const"],
 ['sin preferencia VP9',"['vp9','vp8'] as const","['vp8'] as const"],
 ['resultado de consulta de vídeo','if(await withDeadline','if(!await withDeadline'],
 ['códec elegido','))return codec;',"))return 'vp8';"],
 ['ningún códec compatible','return null;',"return 'vp8';"],
 ['plazo predeterminado','CODEC_TIMEOUT_MS=15_000','CODEC_TIMEOUT_MS=14_000'],
 ['etiqueta VP9/VP8','codec.toUpperCase()','codec.toLowerCase()'],
 ['resultado de consulta de audio',"return withDeadline(probe,signal,timeout,'La consulta de Opus');","return withDeadline(probe,signal,timeout,'La consulta de Opus').then(()=>true);"],
 ['etiqueta Opus',"'La consulta de Opus'","'La consulta de audio'"],
 ['cancelación de vídeo','probe(codec),signal,timeout','probe(codec),undefined,timeout'],
 ['cancelación de audio',"probe,signal,timeout,'La consulta de Opus'","probe,undefined,timeout,'La consulta de Opus'"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-codec-query-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/lib/codec-query.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/codec-query.test.ts','--testTimeout=1500','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==24||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
