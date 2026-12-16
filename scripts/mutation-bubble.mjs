// Validación del estilo de burbuja en una copia aislada.
import {cpSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {spawnSync} from 'node:child_process';
const changes=[
 ['validar color','(c.bubbleColor===undefined || (c.kind===\'text\' && typeof c.bubbleColor===\'string\' && /^#[0-9a-fA-F]{6}$/.test(c.bubbleColor)))','true'],
 ['solo texto color',"c.kind==='text' && typeof c.bubbleColor==='string'","true && typeof c.bubbleColor==='string'"],
 ['formato hexadecimal','/^#[0-9a-fA-F]{6}$/','/^#[0-9a-fA-F]{3,8}$/'],
 ['validar ancho','(c.bubbleWidth===undefined || (c.kind===\'text\' && isFiniteNumber(c.bubbleWidth) && c.bubbleWidth>=10 && c.bubbleWidth<=100))','true'],
 ['solo texto ancho',"c.kind==='text' && isFiniteNumber(c.bubbleWidth)","true && isFiniteNumber(c.bubbleWidth)"],
 ['mínimo ancho','c.bubbleWidth>=10','c.bubbleWidth>=0'],
 ['máximo ancho','c.bubbleWidth<=100','c.bubbleWidth<=101'],
 ['ancho finito','isFiniteNumber(c.bubbleWidth)','typeof c.bubbleWidth===\'number\''],
];
const root=process.cwd(),dir=mkdtempSync(join(tmpdir(),'rewind-bubble-')),results=[];try{cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');const target=join(dir,'src/core/project.ts'),source=readFileSync(target,'utf8'),runner=resolve(root,'node_modules/vitest/vitest.mjs');
 function run(label){const output=join(dir,`${label}.json`),child=spawnSync(process.execPath,[runner,'run','src/core/bubble.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000});let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report};}const base=run('baseline');if(base.child.status!==0||!base.report?.success||base.report.numTotalTests!==23||base.report.numPendingTests!==0)throw Error('La línea base no pasó.');
 for(const [name,before,after] of changes){if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);writeFileSync(target,source.replace(before,after));let r;try{r=run(`m${results.length}`);}finally{writeFileSync(target,source);}const {child,report}=r,complete=report?.numTotalTests===base.report.numTotalTests&&report?.numPendingTests===0&&report.testResults?.every(t=>t.assertionResults?.length>0);const outcome=child.error||child.signal||!complete?'invalid':report.numFailedTests>0&&child.status!==0?'killed':report.success&&child.status===0?'survived':'invalid';results.push({name,outcome});console.log(`${name}: ${outcome}`);}const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);if(counts.survived||counts.invalid)process.exitCode=1;
}finally{rmSync(dir,{recursive:true,force:true});}
