// Mutaciones en una copia aislada; la ejecución nunca altera los fuentes del proyecto.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['congelar proyecto','snapshot=structuredClone(project)','snapshot=project'],
 ['congelar mapa','sources=new Map(files)','sources=files'],
 ['rechazar medio desvinculado al crear','if(asset.unlinked || !file)','if(!file)'],
 ['no ignorar medio faltante','if(asset.unlinked || !file)','if(asset.unlinked)'],
 ['verificar huella al crear','asset.sha256!==undefined && asset.sha256!==sha256','false'],
 ['verificar todos los hashes presentes','asset.sha256!==undefined && asset.sha256!==sha256','asset.sha256===undefined && asset.sha256!==sha256'],
 ['usar hash calculado','entries.push({id:asset.id,size:file.size,sha256})',"entries.push({id:asset.id,size:file.size,sha256:'0'.repeat(64)})"],
 ['rechazar referencia desvinculada al leer','if(asset.unlinked || (asset.sha256!==undefined && asset.sha256!==entry.sha256))','if(asset.sha256!==undefined && asset.sha256!==entry.sha256)'],
 ['verificar referencia al leer','(asset.sha256!==undefined && asset.sha256!==entry.sha256)','false'],
 ['no exigir huella histórica','(asset.sha256!==undefined && asset.sha256!==entry.sha256)','(asset.sha256!==entry.sha256)'],
 ['verificar bytes al leer','if(await digest(file)!==entry.sha256)','if(false)'],
 ['no serializar proyecto posterior','project:snapshot,entries','project,entries'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-backup-consistency-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/lib/backup.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/backup-consistency.test.ts','src/lib/backup.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==42||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
