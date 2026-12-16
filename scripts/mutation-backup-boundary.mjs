// Campaña corta: diez cambios independientes sobre una copia temporal de backup.ts.
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const changes=[
  ['cabecera exacta','header.byteLength>MAX_HEADER','header.byteLength>=MAX_HEADER'],
  ['suma del prefijo','MAGIC.length+4+header.byteLength+total','MAGIC.length-4+header.byteLength+total'],
  ['tamaño total exacto','header.byteLength+total>MAX_BACKUP_BYTES','header.byteLength+total>=MAX_BACKUP_BYTES'],
  ['prefijo truncado','blob.size<MAGIC.length+4','blob.size<MAGIC.length-4'],
  ['límite de cabecera','size>MAX_HEADER || size>blob.size-prefix.length','size>MAX_HEADER && size>blob.size-prefix.length'],
  ['bytes disponibles','size>blob.size-prefix.length','size>blob.size+prefix.length'],
  ['límite de archivo','blob.size>MAX_BACKUP_BYTES','blob.size<MAX_BACKUP_BYTES'],
  ['cabecera vacía','size===0 || size>MAX_HEADER','size!==0 || size>MAX_HEADER'],
  ['proyecto del manifiesto','!projectValid(h.project)','false'],
  ['huella SHA','!/^[0-9a-f]{64}$/.test(entry.sha256)','false'],
];
const root=process.cwd(), output=resolve(process.argv[2]??'mutation-backup-boundary.json'),dir=mkdtempSync(join(tmpdir(),'rewind-backup-mutants-'));
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const target=join(dir,'src/lib/backup.ts'),source=readFileSync(target,'utf8'),test=readFileSync(join(dir,'src/lib/backup.boundary.test.ts'),'utf8');
  const runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(name){const file=join(dir,`${name}.json`);const child=spawnSync(process.execPath,[runner,'run','src/lib/backup.boundary.test.ts','--root',dir,'--reporter=json',`--outputFile=${file}`],{cwd:dir,encoding:'utf8',timeout:20000});let report;try{report=JSON.parse(readFileSync(file,'utf8'));}catch{}return {child,report};}
  const baseline=run('baseline');if(baseline.child.status!==0 || !baseline.report?.success || baseline.report.numTotalTests!==20 || baseline.report.numPendingTests!==0)throw new Error('La línea base de 20 pruebas no pasó.');
  const results=[];
  for(const [name,oldText,newText] of changes){
    if(source.split(oldText).length!==2)throw new Error(`La mutación ${name} no identifica un único lugar.`);
    writeFileSync(target,source.replace(oldText,newText));let result;try{result=run(`mutation-${results.length+1}`);}finally{writeFileSync(target,source);}
    const {child,report}=result;const complete=report?.numTotalTests===20 && report?.numPendingTests===0 && report.testResults?.every(t=>t.assertionResults?.length>0);
    const outcome=child.error || child.signal || !complete?'invalid':report.numFailedTests>0 && child.status!==0?'killed':report.success && child.status===0?'survived':'invalid';
    results.push({id:results.length+1,name,oldText,newText,outcome,failedTests:report?.numFailedTests??null});console.log(`${results.length}/10 ${name}: ${outcome}`);
  }
  const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
  writeFileSync(output,JSON.stringify({description:'10 mutaciones independientes sobre backup.ts; solo se ejecutan 20 pruebas focalizadas.',node:process.version,baselineTests:20,sourceSha256:hash(source),testSha256:hash(test),counts,results},null,2)+'\n');
  console.log(`Detectadas: ${counts.killed}; supervivientes: ${counts.survived}; inválidas: ${counts.invalid}. Informe: ${output}`);if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
