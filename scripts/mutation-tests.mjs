// Mutaciones independientes y deterministas en una copia temporal; nunca modifica src/.
import ts from 'typescript';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const scope=process.argv[3] ?? 'core';
if(!['core','recovery'].includes(scope))throw new Error('Ámbito permitido: core o recovery.');
const files=scope==='core'?['core/project.ts','core/animation.ts','core/timeline.ts','core/effects.ts']:['core/project.ts','core/animation.ts','core/timeline.ts','lib/backup.ts'];
const replacements={'===':'!==','!==':'===','<':'<=','<=':'<','>':'>=','>=':'>','&&':'||','||':'&&','+':'-','-':'+','*':'/','/':'*'};
const output=resolve(process.argv[2] ?? 'mutation-report.json');
const root=process.cwd(), dir=mkdtempSync(join(tmpdir(),'rewind-mutation-'));
const originals=new Map(), candidates=[];
const hash=s=>createHash('sha256').update(s).digest('hex');
try {
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});cpSync(resolve(root,'tests/fixtures'),join(dir,'tests/fixtures'),{recursive:true});
  symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  for(const file of files){
    const text=readFileSync(resolve(root,'src',file),'utf8');originals.set(file,text);
    const ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS), found=[];
    function walk(node){
      if(ts.isBinaryExpression(node)){
        const op=node.operatorToken.getText(ast), replacement=replacements[op];
        if(replacement){const pos=node.operatorToken.getStart(ast);found.push({file,pos,end:node.operatorToken.end,operator:op,replacement,line:ast.getLineAndCharacterOfPosition(pos).line+1});}
      }
      ts.forEachChild(node,walk);
    }
    walk(ast);found.sort((a,b)=>a.pos-b.pos);
    if(found.length<20)throw new Error(`${file}: solo ${found.length} mutaciones candidatas`);
    // Una distribución por todo el archivo, sin elegir en función del resultado.
    for(let i=0;i<20;i++)candidates.push(found[Math.floor(i*(found.length-1)/19)]);
  }
  const runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(name){
    const reportPath=join(dir,`${name}.json`);
    const child=spawnSync(process.execPath,[runner,'run','src','--root',dir,'--reporter=json',`--outputFile=${reportPath}`],{cwd:dir,encoding:'utf8',timeout:20000});
    let report;try{report=JSON.parse(readFileSync(reportPath,'utf8'));}catch{}
    return {status:child.status,signal:child.signal,error:child.error?.message,report,diagnostics:(child.stderr||child.stdout||'').slice(-4000)};
  }
  const base=run('baseline');
  if(base.status!==0 || !base.report?.success || base.report.numTotalTests<=0 || base.report.numPendingTests!==0)throw new Error(`Falló la línea base: ${base.diagnostics}`);
  const expected=base.report.numTotalTests, results=[];
  for(let i=0;i<candidates.length;i++){
    const c=candidates[i],original=originals.get(c.file), path=join(dir,'src',c.file);
    writeFileSync(path,original.slice(0,c.pos)+c.replacement+original.slice(c.end));
    let r;
    try {r=run(`mutant-${i+1}`);} finally {writeFileSync(path,original);}
    // Una excepción en una prueba es detección; error de compilación/carga, timeout o suite incompleta no lo son.
    const complete=r.report && r.report.numTotalTests===expected && r.report.numPendingTests===0 && r.report.testResults?.every(t=>t.assertionResults?.length>0);
    let outcome;
    if(r.error || r.signal || !complete)outcome='invalid';
    else if(r.report.numFailedTests>0 && r.status!==0)outcome='killed';
    else if(r.report.success && r.status===0 && r.report.numPassedTests===expected)outcome='survived';
    else outcome='invalid';
    results.push({...c,id:i+1,outcome,failedTests:r.report?.numFailedTests??null,...(outcome==='invalid'?{diagnostics:r.diagnostics,error:r.error,signal:r.signal}:{} )});
    if((i+1)%10===0)console.log(`${i+1}/${candidates.length} mutaciones evaluadas`);
  }
  const counts={killed:results.filter(r=>r.outcome==='killed').length,survived:results.filter(r=>r.outcome==='survived').length,invalid:results.filter(r=>r.outcome==='invalid').length};
  const findTests=(dir,prefix='')=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{const name=prefix?`${prefix}/${entry.name}`:entry.name;return entry.isDirectory()?findTests(join(dir,entry.name),name):entry.name.endsWith('.test.ts')?[name]:[];});
  const testFiles=findTests(resolve(root,'src')).sort();
  const testSha256=Object.fromEntries(testFiles.map(f=>[f,hash(readFileSync(resolve(root,'src',f),'utf8'))]));
  const report={description:'80 mutaciones de operadores binarios, 20 por archivo; suites Vitest en copia aislada. No cubre toda la aplicación.',scope,node:process.version,baselineTests:expected,testSha256,sourceSha256:Object.fromEntries([...originals].map(([f,s])=>[f,hash(s)])),counts,results};
  writeFileSync(output,JSON.stringify(report,null,2)+'\n');
  console.log(`Detectadas: ${counts.killed}; sobrevivieron: ${counts.survived}; inválidas/incompletas: ${counts.invalid}. Informe: ${output}`);
  if(counts.invalid)process.exitCode=1;
} finally {rmSync(dir,{recursive:true,force:true});}
