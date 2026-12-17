// Pruebas de mutación aisladas del árbol de trabajo.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['resolución','WAVEFORM_BINS=512','WAVEFORM_BINS=256'],
 ['tiempos de bloques','timestamp+i/rate','i/rate'],
 ['ambos canales','Math.max(max,Math.abs(value))','Math.abs(value)'],
 ['picos absolutos','Math.max(max,Math.abs(value))','Math.max(max,value)'],
 ['muestras finitas','Number.isFinite(value)','true'],
 ['límite de pico','Math.min(255,Math.ceil(max*255))','Math.ceil(max*255)'],
 ['conservar máximo por banda','if(level>peaks[bin])peaks[bin]=level','peaks[bin]=level'],
 ['offset del recorte','(a+b)/2-offset','(a+b)/2'],
 ['altura superior','50-peak','50'],
 ['altura inferior','50+peak','50'],
 ['rango negativo','offset<0','false'],
 ['escala horizontal','/duration*512','/duration*256'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-waveform-')),results=[];
try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/lib/waveform.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/waveform.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==15||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
