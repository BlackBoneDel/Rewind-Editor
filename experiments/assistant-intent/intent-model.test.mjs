import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {evaluate,predict,train,validateCorpus} from './intent-model.mjs';

const rows=JSON.parse(await readFile(new URL('./data.json',import.meta.url),'utf8'));
test('el corpus tiene etiquetas y familias separadas y no repite frases normalizadas',()=>{
 assert.doesNotThrow(()=>validateCorpus(rows));
 assert.throws(()=>validateCorpus([...rows,{...rows[0],split:'test',family:'new'}]),/duplicado/);
 assert.throws(()=>validateCorpus([...rows,{...rows[0],split:'test',text:'frase diferente'}]),/familia/);
 assert.throws(()=>validateCorpus([...rows,{...rows[0],label:'delete',text:'otro ejemplo'}]),/inválido/);
});
test('el entrenamiento cambia el modelo, es determinista y no ejecuta acciones',()=>{
 const training=rows.filter(r=>r.split==='train'),a=train(training),b=train(training);
 assert.deepEqual(predict(a,'divide el clip'),predict(b,'divide el clip'));
 assert.equal(predict(a,'divide el clip').label,'split');
 assert.deepEqual(predict(a,''),{label:'none',score:0});
 assert.deepEqual(predict(a,'x'.repeat(121)),{label:'none',score:0});
 assert.throws(()=>train(training.filter(r=>r.label!=='none')),/clase/);
});
test('la matriz y los falsos positivos de abstención suman los casos',()=>{
 const model=train(rows.filter(r=>r.split==='train')),testRows=rows.filter(r=>r.split==='test'),result=evaluate(model,testRows);
 assert.equal(result.total,testRows.length);
 assert.equal(Object.values(result.matrix).flatMap(r=>Object.values(r)).reduce((a,b)=>a+b,0),result.total);
 assert.equal(result.unsafe,Object.entries(result.matrix.none).filter(([label])=>label!=='none').reduce((sum,[,n])=>sum+n,0));
 assert.equal(Object.values(result.families).reduce((sum,f)=>sum+f.total,0),result.total);
});
