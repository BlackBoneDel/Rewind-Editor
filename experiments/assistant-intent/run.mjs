import {readFile} from 'node:fs/promises';
import {evaluate,train,validateCorpus} from './intent-model.mjs';

const rows=JSON.parse(await readFile(new URL('./data.json',import.meta.url),'utf8'));
validateCorpus(rows);
const training=rows.filter(row=>row.split==='train'),test=rows.filter(row=>row.split==='test');
const model=train(training);
console.log(JSON.stringify({experiment:'naive-bayes-trigramas-v1',trainingExamples:training.length,vocabularySize:model.vocabulary.size,train:evaluate(model,training),test:evaluate(model,test)},null,2));
