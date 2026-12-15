// Mutaciones aisladas del adaptador Vorbis; no modifica el árbol de trabajo.
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
const changes = [
  ['reconocimiento de códec', "codec === 'vorbis'", "codec === 'opus'"],
  ['lacing Xiph', 'bytes[0] !== 2', 'bytes[0] === 2'],
  ['longitud de identificación', 'idSize !== 30', 'idSize === 30'],
  ['firma de identificación', '!header(id, 1)', '!header(id, 3)'],
  ['firma de comentarios', '!header(comment, 3)', '!header(comment, 1)'],
  ['firma de configuración', '!header(setup, 5)', '!header(setup, 3)'],
  ['frecuencia de muestreo', 'view.getUint32(12, true) !== rate', 'view.getUint32(12, true) === rate'],
  ['canales de la cabecera', 'id[11] !== channels', 'id[11] === channels'],
  ['bloque mínimo', 'small < 6', 'small < 0'],
  ['límite de paquete', 'packet.data.length > MAX_PACKET', 'packet.data.length > MAX_PACKET * 2'],
  ['paquete vacío', '!packet.data.length || ', ''],
  ['hueco corto', 'delta > .002 && delta < duration', 'delta > .2 && delta < duration'],
  ['superposición', 'delta < -.002', 'delta < -2'],
  ['timestamp de la muestra', 'timestamp:packet.timestamp', 'timestamp:0'],
  ['orden de canales', 'planar.set(ch, i * count)', 'planar.set(ch, (result.channelData.length - 1 - i) * count)'],
];
const root=process.cwd(), dir=mkdtempSync(join(tmpdir(),'rewind-vorbis-mut-')), results=[];
try {
  cpSync(resolve(root,'src'),join(dir,'src'),{recursive:true});cpSync(resolve(root,'tests/fixtures'),join(dir,'tests/fixtures'),{recursive:true});
  symlinkSync(resolve(root,'node_modules'),join(dir,'node_modules'),'dir');
  const file=join(dir,'src/lib/vorbis-decoder.ts'), source=readFileSync(file,'utf8'), runner=resolve(root,'node_modules/vitest/vitest.mjs');
  function run(name) { const output=join(dir,`${name}.json`); const child=spawnSync(process.execPath,[runner,'run','src/lib/vorbis-decoder.test.ts','--root',dir,'--reporter=json',`--outputFile=${output}`],{cwd:dir,encoding:'utf8',timeout:30000}); let report;try{report=JSON.parse(readFileSync(output,'utf8'));}catch{}return {child,report}; }
  const base=run('baseline'); if(base.child.status!==0 || !base.report?.success || base.report.numTotalTests!==18 || base.report.numPendingTests!==0) throw Error('Falló la línea base de 18 pruebas.');
  for(const [name,before,after] of changes) {
    if(source.split(before).length!==2)throw Error(`Mutación no única: ${name}`);
    writeFileSync(file,source.replace(before,after));let result;try{result=run(`m${results.length}`);}finally{writeFileSync(file,source);}
    const {child,report}=result;const complete=report?.numTotalTests===base.report.numTotalTests && report.numPendingTests===0 && report.testResults?.every(t=>t.assertionResults?.length>0);
    const outcome=child.error || child.signal || !complete?'invalid':report.numFailedTests>0 && child.status!==0?'killed':report.success && child.status===0?'survived':'invalid';
    results.push({name,outcome});console.log(`${name}: ${outcome}`);
  }
  const counts={killed:results.filter(x=>x.outcome==='killed').length,survived:results.filter(x=>x.outcome==='survived').length,invalid:results.filter(x=>x.outcome==='invalid').length};
  console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);
  if(process.argv[2])writeFileSync(resolve(process.argv[2]),JSON.stringify({baselineTests:base.report.numTotalTests,counts,results},null,2)+'\n');
  if(counts.invalid || counts.survived)process.exitCode=1;
} finally {rmSync(dir,{recursive:true,force:true});}
