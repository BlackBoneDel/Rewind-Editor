// Mutaciones del catálogo en una copia temporal, sin modificar las fuentes originales.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
const changes=[
 ['validar identificadores','id === LEGACY_PROJECT || PROJECT_ID.test(id)','true'],
 ['separar claves por proyecto',"id===LEGACY_PROJECT ? {current:CURRENT,previous:PREVIOUS,recovery:'recovery-'} : {current:`project:${id}:current`,previous:`project:${id}:previous`,recovery:`project:${id}:recovery-`}","{current:CURRENT,previous:PREVIOUS,recovery:'recovery-'}"],
 ['no crear sobre identificador anterior',"id===LEGACY_PROJECT || !validProjectId(id)","!validProjectId(id)"],
 ['validar proyecto al crear',"if(!projectValid(project))throw new Error('El proyecto no es válido y no se guardó.');","if(false)throw new Error('El proyecto no es válido y no se guardó.');"],
 ['congelar proyecto al crear','snapshot=structuredClone(project),key=projectKeys(id).current','snapshot=project,key=projectKeys(id).current'],
 ['crear sin sobrescritura',"store=>store.add(snapshot,key)","store=>store.put(snapshot,key)"],
 ['guardar versión anterior por proyecto','store.put(old, keys.previous)','store.put(old, PREVIOUS)'],
 ['recuperar versión del proyecto','const previous = store.get(keys.previous)','const previous = store.get(PREVIOUS)'],
 ['listar proyecto anterior',"key===CURRENT?LEGACY_PROJECT:match?.[1]","key===CURRENT?undefined:match?.[1]"],
 ['listar proyecto actual',"/^project:([0-9a-f-]+):current$/i","/^project:([0-9a-f-]+):previous$/i"],
 ['detectar proyectos dañados','try{valid=projectValid(value);}','try{valid=true;}'],
 ['rechazar borrado ausente',"if(current.result===undefined)throw new Error('El proyecto ya no existe.');","if(false)throw new Error('El proyecto ya no existe.');"],
 ['eliminar estado actual','store.delete(keys.current);store.delete(keys.previous);','store.delete(keys.previous);'],
 ['eliminar versión anterior','store.delete(keys.current);store.delete(keys.previous);','store.delete(keys.current);'],
 ['eliminar archivos de recuperación','if(item){item.delete();item.continue();}','if(item){item.continue();}'],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-catalog-')),results=[];
try{
 cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
 const target=join(dir,'src/lib/storage.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/lib/project-catalog.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return{child,report};}
 const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==42||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}
  const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);
  const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);
 }
 const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
 if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
