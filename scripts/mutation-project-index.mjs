// Campaña focalizada de referencias indexadas; utiliza una copia temporal del código.
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const mutations=[
  ['demo opcional','a.demo===undefined','a.demo!==undefined'],
  ['matrices dispersas','for (const collection of [p.tracks,p.clips,p.assets]) for (const item of collection) if (item == null) return false;',''],
  ['tipo del recurso','assetsById.get(c.assetId)===c.kind','assetsById.get(c.assetId)!==c.kind'],
  ['tipo de pista',"tracksById.get(c.trackId)===(c.kind==='text'?'text':c.kind==='audio'?'audio':'video')","tracksById.get(c.trackId)!==(c.kind==='text'?'text':c.kind==='audio'?'audio':'video')"],
  ['identificador de recurso','[asset.id, asset.kind]','[asset.name, asset.kind]'],
  ['identificador de pista','[track.id, track.kind]','[track.name, track.kind]'],
  ['valor del recurso','[asset.id, asset.kind]','[asset.id, asset.name]'],
  ['valor de la pista','[track.id, track.kind]','[track.id, track.name]'],
  ['clip de texto',"c.kind==='text'?typeof c.text==='string'","c.kind==='audio'?typeof c.text==='string'"],
  ['pista de texto',"c.kind==='text'?'text':c.kind==='audio'?'audio':'video'","c.kind==='text'?'audio':c.kind==='audio'?'audio':'video'"],
  ['pista de audio',"c.kind==='text'?'text':c.kind==='audio'?'audio':'video'","c.kind==='text'?'text':c.kind==='audio'?'video':'video'"],
  ['pista de vídeo',"c.kind==='text'?'text':c.kind==='audio'?'audio':'video'","c.kind==='text'?'text':c.kind==='audio'?'audio':'text'"],
  ['recurso obligatorio',"typeof c.assetId==='string' && assetsById.get(c.assetId)===c.kind","typeof c.assetId==='string' || assetsById.get(c.assetId)===c.kind"],
  ['referencia obligatoria',"&& tracksById.get(c.trackId)===(c.kind==='text'?'text':c.kind==='audio'?'audio':'video')","|| tracksById.get(c.trackId)===(c.kind==='text'?'text':c.kind==='audio'?'audio':'video')"],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-project-index-')),results=[];
try{
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const file=join(dir,'src/core/project.ts'),source=readFileSync(file,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(name){const output=join(dir,`${name}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/project.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
  const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==71||base.report.numPendingTests!==0)throw Error('La línea base de 71 pruebas falló.');
  for(const [name,before,after] of mutations){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(file,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(file,source);}
    const complete=r.report?.numTotalTests===base.report.numTotalTests&&r.report.numPendingTests===0&&r.report.testResults?.every(t=>t.assertionResults?.length>0);
    const outcome=r.child.error||r.child.signal||!complete?'invalid':r.report.numFailedTests>0&&r.child.status!==0?'killed':r.report.success&&r.child.status===0?'survived':'invalid';
    results.push({name,outcome});console.log(`${name}: ${outcome}`);
  }
  const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
  if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');
  console.log(`Detectadas: ${counts.killed}; supervivientes: ${counts.survived}; inválidas: ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
