// Mutaciones en una copia temporal; nunca altera el editor en uso.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['formato real','await ask(()=>input.getFormat())!==MP3','false'],
 ['códec','await ask(()=>track.getCodec())!==\'mp3\'','false'],
 ['canales','channels>2','channels>3'],
 ['frecuencia máxima','rate>48000','rate>96000'],
 ['duración máxima','duration>MAX_PREPARED_SECONDS','false'],
 ['prerroll negativo','first<-.15','first<-.3'],
 ['memoria estimada','Math.ceil((duration+Math.max(0,-first))*rate)*channels*4>MAX_PREPARED_BYTES','false'],
 ['capacidad de decodificar','!(await ask(()=>track.canDecode()))','false'],
 ['canales de bloque','b.numberOfChannels!==channels','false'],
 ['duración de bloque','Math.abs(sample.duration-b.length/rate)>.000001','false'],
 ['continuidad','Math.abs(sample.timestamp-end)>.000001','false'],
 ['duración final','Math.abs(end-duration)>.001','false'],
 ['frecuencia de bloque','b.sampleRate!==rate','false'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-mp3-waveform-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/lib/analyze-mp3.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/analyze-mp3.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==11||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
