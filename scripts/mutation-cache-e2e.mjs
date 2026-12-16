// Mutaciones E2E de caché en copias temporales; no toca el código original.
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import net from 'node:net';

const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-cache-e2e-'));
const output=resolve(process.argv[2]??join(tmpdir(),'rewind-cache-e2e-report.json'));
const hash=x=>createHash('sha256').update(x).digest('hex');
const cases=[
 {name:'origen del medio',file:'src/lib/open-project.ts',grep:'convertir un medio local en ejemplo',old:'cachedAssetFile(asset,files,metadata)',replacement:'files.get(asset.id)'},
 {name:'conservar URL compatible',grep:'reutiliza la URL existente',old:'if(blob && fileCache.current.get(asset.id)!==blob)cacheFile(asset.id,blob,asset)',replacement:'if(blob)cacheFile(asset.id,blob,asset)'},
 {name:'colisión al importar',grep:'UUID de importación colisiona',old:'||fileCache.current.has(asset.id)',replacement:''},
 {name:'colisión al relocalizar',grep:'UUID de relocalización colisiona',old:"if(fileCache.current.has(info.id))throw new Error('No se pudo asignar un identificador seguro al archivo.');",replacement:''},
 {name:'colisión al restaurar',grep:'UUID reservado por el historial',old:'new Set([...original.assets.map(asset=>asset.id),...fileCache.current.keys()])',replacement:'new Set(original.assets.map(asset=>asset.id))'},
];
const server=net.createServer();await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));const port=server.address().port;await new Promise(ok=>server.close(ok));
try{
 for(const path of ['src','tests','public'])cpSync(resolve(root,path),join(dir,path),{recursive:true});
 for(const path of ['index.html','package.json','tsconfig.json','vite.config.ts'])cpSync(resolve(root,path),join(dir,path));
 symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 writeFileSync(join(dir,'playwright.config.ts'),readFileSync(resolve(root,'playwright.config.ts'),'utf8').replaceAll('5174',String(port)));
 const runner=resolve(root,'node_modules/@playwright/test/cli.js'),spec='tests/e2e/cache-safety.spec.ts';
 function run(grep,label){
   const reportFile=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'test',spec,'--grep',grep,'--workers=1','--reporter=json'],{cwd:dir,env:{...process.env,PLAYWRIGHT_JSON_OUTPUT_NAME:reportFile,FORCE_COLOR:'0'},encoding:'utf8',timeout:90000});
   let report;try{report=JSON.parse(readFileSync(reportFile,'utf8'));}catch{}
   const specs=[];function visit(suites){for(const suite of suites??[]){specs.push(...(suite.specs??[]));visit(suite.suites);}}visit(report?.suites);
   const tests=specs.flatMap(s=>s.tests??[]),errors=tests.flatMap(t=>t.results??[]).flatMap(r=>r.errors??[]).map(e=>e.message??'').join('\n');return {child,report,tests,errors};
 }
 const results=[];
 for(const c of cases){
   const target=join(dir,c.file??'src/App.tsx'),source=readFileSync(target,'utf8');
   if(source.split(c.old).length!==2)throw Error(`Mutación no única: ${c.name}`);
   const base=run(c.grep,`baseline-${results.length}`);
   if(base.child.status!==0 || base.report?.stats?.expected!==1 || base.report?.stats?.skipped!==0 || base.tests.length!==1)throw Error(`Falló línea base ${c.name}: ${base.child.stderr}\n${base.errors}`);
   writeFileSync(target,source.replace(c.old,c.replacement));let r;try{r=run(c.grep,`mutant-${results.length}`);}finally{writeFileSync(target,source);}
   const killed=r.child.status!==0&&!r.child.error&&r.report?.stats?.unexpected===1&&r.report?.stats?.skipped===0&&r.tests.length===1&&r.errors.includes('expect(');
   const survived=r.child.status===0&&r.report?.stats?.expected===1&&r.tests.length===1;
   const outcome=killed?'killed':survived?'survived':'invalid';results.push({name:c.name,outcome,...(outcome==='invalid'?{diagnostics:(r.errors||r.child.stderr||r.child.stdout).slice(-3000),error:r.child.error?.message}:{})});console.log(`${c.name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 writeFileSync(output,JSON.stringify({description:'Mutaciones E2E en copia aislada; no cubre toda la interfaz.',node:process.version,sourceSha256:hash(readFileSync(join(dir,'src/App.tsx'))),openProjectSha256:hash(readFileSync(join(dir,'src/lib/open-project.ts'))),testSha256:hash(readFileSync(resolve(root,spec),'utf8')),counts,results},null,2)+'\n');
 console.log(`Detectadas ${counts.killed}, supervivientes ${counts.survived}, inválidas ${counts.invalid}; informe temporal: ${output}`);if(counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
