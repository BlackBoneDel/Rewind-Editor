// Muestreo completo de operadores binarios de la regla y de timelineFits; copia aislada.
import ts from 'typescript';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const operators={'===':'!==','!==':'===','<':'<=','<=':'<','>':'>=','>=':'>','&&':'||','||':'&&','+':'-','-':'+','*':'/','/':'*'};
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-time-mutants-')),output=resolve(process.argv[2]??'mutation-timeline-safety.json');
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});cpSync(resolve(root,'tests/fixtures'),join(dir,'tests/fixtures'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const files=['core/project.ts','core/ruler.ts'],sources=new Map(),candidates=[];
  for(const file of files){
    const text=readFileSync(resolve(root,'src',file),'utf8');sources.set(file,text);
    const ast=ts.createSourceFile(file,text,ts.ScriptTarget.Latest,true,ts.ScriptKind.TS);
    const start=file.endsWith('project.ts')?text.indexOf('export const timelineFits'):0;
    const end=file.endsWith('project.ts')?text.indexOf('export const uid'):text.length;
    if(start<0||end<start)throw Error('No se identificó la sección.');
    function walk(node){
      if(ts.isBinaryExpression(node)){
        const pos=node.operatorToken.getStart(ast),op=node.operatorToken.getText(ast);
        if(pos>=start && node.operatorToken.end<=end && operators[op])candidates.push({file,pos,end:node.operatorToken.end,operator:op,replacement:operators[op],line:ast.getLineAndCharacterOfPosition(pos).line+1});
      }
      ts.forEachChild(node,walk);
    }
    walk(ast);
  }
  const runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(name){const file=join(dir,`${name}.json`);const child=spawnSync(process.execPath,[runner,'run','src','--root',dir,'--reporter=json',`--outputFile=${file}`],{cwd:dir,encoding:'utf8',timeout:20000});let report;try{report=JSON.parse(readFileSync(file,'utf8'));}catch{}return {child,report};}
  const base=run('baseline');if(base.child.status!==0 || !base.report?.success || base.report.numTotalTests<=0 || base.report.numPendingTests!==0)throw Error('Falló la línea base.');
  const expected=base.report.numTotalTests,results=[];
  for(const c of candidates){
    const path=join(dir,'src',c.file),source=sources.get(c.file);writeFileSync(path,source.slice(0,c.pos)+c.replacement+source.slice(c.end));
    let r;try{r=run(`mutant-${results.length+1}`);}finally{writeFileSync(path,source);}
    const complete=r.report?.numTotalTests===expected && r.report.numPendingTests===0 && r.report.testResults?.every(t=>t.assertionResults?.length>0);
    const outcome=r.child.error || r.child.signal || !complete?'invalid':r.report.numFailedTests>0&&r.child.status!==0?'killed':r.report.success&&r.child.status===0?'survived':'invalid';
    results.push({...c,id:results.length+1,outcome,failedTests:r.report?.numFailedTests??null});console.log(`${results.length}/${candidates.length} ${c.file}:${c.line} ${c.operator}→${c.replacement}: ${outcome}`);
  }
  const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
  const findTests=(dir,prefix='')=>readdirSync(dir,{withFileTypes:true}).flatMap(e=>{const n=prefix?`${prefix}/${e.name}`:e.name;return e.isDirectory()?findTests(join(dir,e.name),n):e.name.endsWith('.test.ts')?[n]:[];});
  const tests=findTests(resolve(root,'src')).sort();
  writeFileSync(output,JSON.stringify({description:'Operadores binarios de timelineFits y ruler.ts; suite Vitest completa; copia aislada.',node:process.version,baselineTests:expected,sourceSha256:Object.fromEntries([...sources].map(([f,s])=>[f,hash(s)])),testSha256:Object.fromEntries(tests.map(f=>[f,hash(readFileSync(resolve(root,'src',f),'utf8'))])),counts,results},null,2)+'\n');
  console.log(`Detectadas: ${counts.killed}; supervivientes: ${counts.survived}; inválidas: ${counts.invalid}. Informe: ${output}`);if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
