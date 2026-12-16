// Mutaciones focalizadas del worker y su registro, en copia aislada.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['archivos de instalación','offline-worker.js',"await cache.addAll(urls.map(url => new Request(url, { cache: 'no-store' })))",'await cache.addAll([])'],
 ['evitar caché HTTP parcial','offline-worker.js',"new Request(url, { cache: 'no-store' })",'new Request(url)'],
 ['borrar caché incompleta','offline-worker.js','await caches.delete(CACHE_NAME); throw error;','throw error;'],
 ['conservar aplicación ajena','offline-worker.js',"name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME","name !== CACHE_NAME"],
 ['conservar versión actual','offline-worker.js',"name.startsWith(CACHE_PREFIX) && name !== CACHE_NAME","name.startsWith(CACHE_PREFIX)"],
 ['sólo peticiones GET','offline-worker.js',"request.method !== 'GET' || request.headers.has('range')","request.headers.has('range')"],
 ['no interceptar rangos','offline-worker.js',"request.method !== 'GET' || request.headers.has('range')","request.method !== 'GET'"],
 ['mismo origen','offline-worker.js',"if (url.origin !== scope.origin) return;","if (false) return;"],
 ['lista explícita','offline-worker.js',"if (!navigation && !allowed.has(key)) return;","if (false) return;"],
 ['navegación en el ámbito','offline-worker.js',"url.pathname === scope.pathname || url.pathname === new URL(index).pathname","true"],
 ['índice de navegación','offline-worker.js','const key = navigation ? index : request.url;','const key = request.url;'],
 ['cachear índice correcto','offline-worker.js','await cache.match(key)','await cache.match(index)'],
 ['red si falta caché','offline-worker.js','?? fetch(request)','?? "missing"'],
 ['seguridad del contexto','offline.ts','!environment.secure||!environment.serviceWorker','!environment.serviceWorker'],
 ['registro solo en producción','offline.ts','if(!environment.enabled)return ()=>{};','if(false)return ()=>{};'],
 ['fallo de instalación','offline.ts',"worker.state==='redundant'","worker.state==='installed'"],
 ['no publicar tras cancelación','offline.ts','if(finished||cancelled)return;','if(finished)return;'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-offline-mut-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/offline.test.ts','src/lib/offline-worker.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==43||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,file,before,after] of changes){const target=join(dir,'src/lib',file),source=readFileSync(target,'utf8');if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
