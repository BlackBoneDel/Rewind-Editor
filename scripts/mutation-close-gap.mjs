// Mutaciones aisladas del cierre de huecos, con línea base y reporte completo.
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const changes=[
  ['pista desbloqueada','!selected || !editable(p,selected)','!selected'],
  ['pista anterior','clip.trackId!==selected.trackId || clip.start>=selected.start','false || clip.start>=selected.start'],
  ['solo anteriores','clip.trackId!==selected.trackId || clip.start>=selected.start','clip.trackId!==selected.trackId'],
  ['rechazar superposición','if(previousEnd>selected.start)return null;','if(false)return null;'],
  ['contigüidad permitida','previousEnd>selected.start','previousEnd>=selected.start'],
  ['mayor extremo','Math.max(end,previousEnd)','Math.min(end,previousEnd)'],
  ['extremo anterior','end=Math.max(end,previousEnd)','end=Math.max(end,clip.start)'],
  ['hueco real','selected.start-end','selected.start'],
  ['sin hueco no editar','if(gap<=0)return p;','if(gap<0)return p;'],
  ['pista a desplazar','clip.trackId===selected.trackId && clip.start>=selected.start','clip.start>=selected.start'],
  ['posteriores a desplazar','clip.trackId===selected.trackId && clip.start>=selected.start','clip.trackId===selected.trackId'],
  ['inicio seleccionado','clip.start===selected.start?end:clip.start-gap','clip.start===selected.start?0:clip.start-gap'],
  ['distancia posterior','clip.start===selected.start?end:clip.start-gap','clip.start===selected.start?end:clip.start+gap'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-close-gap-')),results=[];
try{
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const target=join(dir,'src/core/timeline.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/close-gap.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
  const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==23||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
  for(const [name,before,after] of changes){
    if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);
    writeFileSync(target,source.replace(before,after));let result;try{result=run(`m${results.length}`);}finally{writeFileSync(target,source);}
    const {child,report}=result,complete=report?.numTotalTests===base.report.numTotalTests && report?.numPendingTests===0 && report.testResults?.every(t=>t.assertionResults?.length>0);
    const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';
    results.push({name,outcome,failedTests:report?.numFailedTests??null});console.log(`${name}: ${outcome}`);
  }
  const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
  console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);
  if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');
  if(counts.invalid||counts.survived)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
