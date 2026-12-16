// Mutaciones aisladas de espera y limpieza de importación; no modifica los fuentes de trabajo.
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

const changes = [
  ['temporizador', 'media-metadata.ts', 'clearTimeout(timer);', ''],
  ['retirar metadatos', 'media-metadata.ts', "element.removeEventListener('loadedmetadata', loaded);", ''],
  ['retirar error', 'media-metadata.ts', "element.removeEventListener('error', failed);", ''],
  ['plazo', 'media-metadata.ts', '))), timeoutMs);', '))), timeoutMs * 100);'],
  ['plazo rechaza', 'media-metadata.ts', 'reject(new Error(`La lectura de ${name} tardó demasiado. Este navegador puede no admitir el formato.`))', 'resolve()'],
  ['asignar URL', 'media-metadata.ts', 'element.src = url;', "element.src = '';"],
  ['escuchar antes de asignar', 'media-metadata.ts', "element.addEventListener('loadedmetadata', loaded);", ''],
  ['error rechaza', 'media-metadata.ts', 'reject(new Error(`El navegador no puede abrir ${name}`))', 'resolve()'],
  ['error del setter', 'media-metadata.ts', 'finish(() => reject(error));', 'finish(resolve);'],
  ['éxito', 'media-metadata.ts', 'const loaded = () => finish(resolve);', "const loaded = () => finish(() => reject(new Error('error')));"],
  ['revocar URL', 'media.ts', 'URL.revokeObjectURL(url);', ''],
  ['liberar origen', 'media.ts', "el.removeAttribute('src');", ''],
  ['detener carga', 'media.ts', 'el.load();', ''],
];
const root = process.cwd(), dir = mkdtempSync(join(tmpdir(), 'rewind-media-mut-')), results = [];
try {
  cpSync(resolve(root, 'src'), join(dir, 'src'), { recursive: true });
  symlinkSync(resolve(root, 'node_modules'), join(dir, 'node_modules'), 'dir');
  const runner = resolve(root, 'node_modules/vitest/vitest.mjs');
  function run(name) {
    const reportFile = join(dir, `${name}.json`);
    const child = spawnSync(process.execPath, [runner, 'run', 'src/lib/media-metadata.test.ts', 'src/lib/media.test.ts', '--root', dir, '--reporter=json', `--outputFile=${reportFile}`], { cwd: dir, encoding: 'utf8', timeout: 30000 });
    let report; try { report = JSON.parse(readFileSync(reportFile, 'utf8')); } catch { /* reporte incompleto */ }
    return { child, report };
  }
  const base = run('baseline');
  if (base.child.status !== 0 || !base.report?.success || base.report.numTotalTests !== 13 || base.report.numPendingTests !== 0) throw Error('Falló la línea base de 13 pruebas.');
  for (const [name, target, before, after] of changes) {
    const file = join(dir, 'src/lib', target), source = readFileSync(file, 'utf8');
    if (source.split(before).length !== 2) throw Error(`Mutación no única: ${name}`);
    writeFileSync(file, source.replace(before, after)); let result;
    try { result = run(`m${results.length}`); } finally { writeFileSync(file, source); }
    const { child, report } = result;
    const complete = report?.numTotalTests === base.report.numTotalTests && report.numPendingTests === 0 && report.testResults?.every(t => t.assertionResults?.length > 0);
    const outcome = child.error || child.signal || !complete ? 'invalid' : report.numFailedTests > 0 && child.status !== 0 ? 'killed' : report.success && child.status === 0 ? 'survived' : 'invalid';
    results.push({ name, outcome }); console.log(`${name}: ${outcome}`);
  }
  const counts = { killed: results.filter(x => x.outcome === 'killed').length, survived: results.filter(x => x.outcome === 'survived').length, invalid: results.filter(x => x.outcome === 'invalid').length };
  console.log(`Detectadas ${counts.killed}; supervivientes ${counts.survived}; inválidas ${counts.invalid}.`);
  if (process.argv[2]) writeFileSync(resolve(process.argv[2]), JSON.stringify({ baselineTests: base.report.numTotalTests, counts, results }, null, 2) + '\n');
  if (counts.invalid || counts.survived) process.exitCode = 1;
} finally { rmSync(dir, { recursive: true, force: true }); }
