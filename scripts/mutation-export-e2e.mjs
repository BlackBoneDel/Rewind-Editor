// Tres mutaciones independientes de export.ts, probadas en Chromium en una copia temporal.
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import net from 'node:net';

const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-export-mut-')),output=resolve(process.argv[2]??'mutation-export-e2e.json');
const hash=x=>createHash('sha256').update(x).digest('hex');
const changes=[
 {name:'rechazo de audio inexistente',file:'tests/e2e/invalid-audio.spec.ts',grep:'no exporta silenciosamente',old:"if (asset.kind==='audio' && !audio)",replacement:'if (false)',assertion:'toContainText'},
 {name:'desplazar audio 200 ms',file:'tests/e2e/sync.spec.ts',grep:'sin recorte',old:'sampleStart=c.start + sample.timestamp-c.offset',replacement:'sampleStart=c.start + sample.timestamp-c.offset+0.2',assertion:'toBeLessThanOrEqual'},
 {name:'adelantar video 200 ms',file:'tests/e2e/sync.spec.ts',grep:'sin recorte',old:'c.offset+t-c.start)),jobSignal',replacement:'c.offset+t-c.start+0.2)),jobSignal',assertion:'toBeLessThanOrEqual'},
];
const server=net.createServer();await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));const port=server.address().port;await new Promise(ok=>server.close(ok));
try{
 for(const path of ['src','tests','public'])cpSync(resolve(root,path),join(dir,path),{recursive:true});
 for(const path of ['index.html','package.json','tsconfig.json','vite.config.ts'])cpSync(resolve(root,path),join(dir,path));
 symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const config=readFileSync(resolve(root,'playwright.config.ts'),'utf8').replaceAll('5174',String(port));writeFileSync(join(dir,'playwright.config.ts'),config);
 const target=join(dir,'src/lib/export.ts'),source=readFileSync(target,'utf8');
 const runner=resolve(root,'node_modules/@playwright/test/cli.js');
 function run(spec,grep,label){
   const reportFile=join(dir,`${label}.json`);
   const child=spawnSync(process.execPath,[runner,'test',spec,'--grep',grep,'--workers=1','--reporter=json'],{cwd:dir,env:{...process.env,PLAYWRIGHT_JSON_OUTPUT_NAME:reportFile,FORCE_COLOR:'0'},encoding:'utf8',timeout:120000});
   let report;try{report=JSON.parse(readFileSync(reportFile,'utf8'));}catch{}
   const specs=[];function visit(suites){for(const suite of suites??[]){specs.push(...(suite.specs??[]));visit(suite.suites);}}visit(report?.suites);
   const tests=specs.flatMap(s=>s.tests??[]),results=tests.flatMap(t=>t.results??[]);
   return {child,report,tests,results,errors:results.flatMap(r=>r.errors??[]).map(e=>e.message??'').join('\n')};
 }
 const baseline=[];
 for(const [file,grep] of [[changes[0].file,changes[0].grep],[changes[1].file,changes[1].grep]]){
   const r=run(file,grep,`baseline-${baseline.length}`);
   if(r.child.status!==0 || r.report?.stats?.expected!==1 || r.report?.stats?.skipped!==0 || r.tests.length!==1)throw Error(`Falló la línea base ${file}: ${r.child.stderr}\n${r.errors}`);
   baseline.push({file,grep,passed:1});console.log(`Línea base ${file}: aprobada`);
 }
 const results=[];
 for(const c of changes){
   if(source.split(c.old).length!==2)throw Error(`Mutación no única: ${c.name}`);
   writeFileSync(target,source.replace(c.old,c.replacement));let r;try{r=run(c.file,c.grep,`mutant-${results.length+1}`);}finally{writeFileSync(target,source);}
   const killed=r.child.status!==0 && !r.child.error && r.report?.stats?.unexpected===1 && r.report?.stats?.skipped===0 && r.tests.length===1 && r.errors.includes(c.assertion);
   const survived=r.child.status===0 && r.report?.stats?.expected===1 && r.tests.length===1;
   const outcome=killed?'killed':survived?'survived':'invalid';
   results.push({name:c.name,outcome,...(outcome==='invalid'?{error:r.child.error?.message,diagnostics:(r.errors||r.child.stderr||r.child.stdout).slice(-3000)}:{})});
   console.log(`${c.name}: ${outcome}`);
 }
 const counts={killed:results.filter(r=>r.outcome==='killed').length,survived:results.filter(r=>r.outcome==='survived').length,invalid:results.filter(r=>r.outcome==='invalid').length};
 writeFileSync(output,JSON.stringify({description:'Mutaciones E2E de export.ts, con Chromium y Vite en copia temporal; no cubre todo el exportador.',node:process.version,sourceSha256:hash(source),testsSha256:Object.fromEntries([...new Set(changes.map(x=>x.file))].map(f=>[f,hash(readFileSync(resolve(root,f),'utf8'))])),baseline,counts,results},null,2)+'\n');
 console.log(`Detectadas ${counts.killed}, supervivientes ${counts.survived}, inválidas ${counts.invalid}. ${output}`);if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
