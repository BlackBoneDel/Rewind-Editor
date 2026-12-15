// Campaña corta: diez cambios independientes sobre una copia temporal de relink.ts.
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const changes=[
  ['tipo de medio',"!asset || replacement.kind!==asset.kind","!asset && replacement.kind!==asset.kind"],
  ['identificador vacío',"!replacement.id || project.assets.some","!replacement.id && project.assets.some"],
  ['identificador duplicado',"a.id===replacement.id","a.id!==replacement.id"],
  ['mayor duración utilizada',"Math.max(end,c.offset+c.duration)","Math.min(end,c.offset+c.duration)"],
  ['clips del medio',"c.assetId===previousId?Math.max(end","c.assetId!==previousId?Math.max(end"],
  ['offset más duración',"c.offset+c.duration","c.offset-c.duration"],
  ['duración de imágenes',"replacement.kind!=='image' &&","replacement.kind!=='image' ||"],
  ['comparación de duración',"replacement.duration+0.05<required","replacement.duration+0.05>required"],
  ['nombre original',"name:asset.name","name:replacement.name"],
  ['referencias de clips',"c.assetId===previousId?{...c,assetId:replacement.id}","c.assetId!==previousId?{...c,assetId:replacement.id}"],
];
const root=process.cwd(), output=resolve(process.argv[2]??'mutation-relink.json'),dir=mkdtempSync(join(tmpdir(),'rewind-backup-mutants-'));
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const target=join(dir,'src/core/relink.ts'),source=readFileSync(target,'utf8'),test=readFileSync(join(dir,'src/core/relink.test.ts'),'utf8');
  const runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(name){const file=join(dir,`${name}.json`);const child=spawnSync(process.execPath,[runner,'run','src/core/relink.test.ts','--root',dir,'--reporter=json',`--outputFile=${file}`],{cwd:dir,encoding:'utf8',timeout:20000});let report;try{report=JSON.parse(readFileSync(file,'utf8'));}catch{}return {child,report};}
  const baseline=run('baseline');if(baseline.child.status!==0 || !baseline.report?.success || baseline.report.numTotalTests!==14 || baseline.report.numPendingTests!==0)throw new Error('La línea base de 14 pruebas no pasó.');
  const results=[];
  for(const [name,oldText,newText] of changes){
    if(source.split(oldText).length!==2)throw new Error(`La mutación ${name} no identifica un único lugar.`);
    writeFileSync(target,source.replace(oldText,newText));let result;try{result=run(`mutation-${results.length+1}`);}finally{writeFileSync(target,source);}
    const {child,report}=result;const complete=report?.numTotalTests===14 && report?.numPendingTests===0 && report.testResults?.every(t=>t.assertionResults?.length>0);
    const outcome=child.error || child.signal || !complete?'invalid':report.numFailedTests>0 && child.status!==0?'killed':report.success && child.status===0?'survived':'invalid';
    results.push({id:results.length+1,name,oldText,newText,outcome,failedTests:report?.numFailedTests??null});console.log(`${results.length}/10 ${name}: ${outcome}`);
  }
  const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
  writeFileSync(output,JSON.stringify({description:'10 mutaciones independientes sobre relink.ts; solo se ejecutan 14 pruebas focalizadas.',node:process.version,baselineTests:14,sourceSha256:hash(source),testSha256:hash(test),counts,results},null,2)+'\n');
  console.log(`Detectadas: ${counts.killed}; supervivientes: ${counts.survived}; inválidas: ${counts.invalid}. Informe: ${output}`);if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
