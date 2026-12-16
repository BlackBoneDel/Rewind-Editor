import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const runs=Number(process.argv[2] ?? 80);
if(!Number.isSafeInteger(runs) || runs<1 || runs>10000){console.error('Indica un número entero de ejecuciones entre 1 y 10000.');process.exit(1);}
const dir=mkdtempSync(join(tmpdir(),'rewind-tests-'));
let passedRuns=0, passedTests=0, expected;
try {
  for(let i=1;i<=runs;i++){
    const resultPath=join(dir,`run-${i}.json`);
    const proc=spawnSync(process.execPath,[resolve('node_modules/vitest/vitest.mjs'),'run','src','--reporter=json',`--outputFile=${resultPath}`],{encoding:'utf8'});
    let report;
    try { report=JSON.parse(readFileSync(resultPath,'utf8')); } catch { /* no report: failure */ }
    if(expected===undefined && report?.numTotalTests>0)expected=report.numTotalTests;
    const ok=proc.status===0 && report?.success && report.numTotalTests===expected && report.numPassedTests===expected && report.numFailedTests===0 && report.numPendingTests===0;
    if(ok){passedRuns++;passedTests+=report.numPassedTests;}
    else console.error(`Ejecución ${i} fallida.\n${proc.error ?? proc.stderr ?? ''}\n${proc.stdout ?? ''}`);
    if(i%10===0 || i===runs)console.log(`${i}/${runs} ejecuciones; ${passedRuns} correctas`);
  }
  console.log(`${passedRuns}/${runs} ejecuciones correctas; ${passedTests} pruebas individuales aprobadas.`);
  if(passedRuns!==runs)process.exitCode=1;
} finally { rmSync(dir,{recursive:true,force:true}); }
