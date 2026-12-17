// Mutaciones aisladas del orden individual: nunca modifica el árbol de trabajo.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['excluir audio',"if(clip.kind==='audio')continue;",'if(false)continue;'],
 ['orden por pistas','i=project.tracks.length-1;i>=0;i--','i=0;i<project.tracks.length;i++'],
 ['respetar orden guardado','if(!project.layerOrder?.length)return base;','if(true)return base;'],
 ['referencias obsoletas','if(!ordered.length)return base;','if(!ordered.length)return [];'],
 ['insertar tras vecino','anchor=clip.id;continue;','anchor=null;continue;'],
 ['bloqueo de pista','!track||track.locked','!track'],
 ['tipo visual',"clip.kind==='audio'||!track","!track"],
 ['enviar al frente',"move==='front'?order.length-1","move==='front'?0"],
 ['enviar al fondo',"move==='back'?0","move==='back'?order.length-1"],
 ['avanzar una capa','index+1):move', 'index+2):move'],
 ['retroceder una capa','index-1):index','index-2):index'],
 ['guardar orden','layerOrder:order.map(c=>c.id)','layerOrder:project.layerOrder'],
 ['restablecer orden','layerOrder:undefined','layerOrder:project.layerOrder'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-clip-order-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/core/clip-order.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/clip-order.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==20||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
