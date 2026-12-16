// Comprueba las reglas de nombres de descarga en una copia temporal.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['normalización','normalize(\'NFKD\')','normalize(\'NFC\')'],
 ['diacríticos',".replace(/[\\u0300-\\u036f]/g,'')",''],
 ['separadores',".replace(/[^a-z0-9_-]+/gi,'-')",'.replace(/[^a-z0-9_-]+/gi,\'_\')'],
 ['recorte de guiones',".replace(/^-+|-+$/g,'')",''],
 ['límite de entrada','name.slice(0,256)','name'],
 ['límite de salida','.slice(0,100)','.slice(0,99)'],
 ['nombres reservados','/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(stem)','false'],
 ['mayúsculas reservadas','/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i','/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/'],
 ['prefijo seguro','`rewind-${stem}`','stem'],
 ['nombre vacío',"safe||'rewind'","safe||'video'"],
 ['extensión','${safe||\'rewind\'}.${extension}','${safe||\'rewind\'}'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-filenames-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/lib/filename.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/filename.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==32||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
