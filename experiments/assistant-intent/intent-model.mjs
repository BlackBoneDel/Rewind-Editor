// Experimento independiente: no se importa en la aplicación ni ejecuta acciones.
export const LABELS=['split','close-gap','marker','none'];
const normalize=text=>text.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ').trim();
const features=text=>{
 const value=`  ${normalize(text)}  `,grams=new Set();
 for(let i=0;i+3<=value.length;i++)grams.add(value.slice(i,i+3));
 return grams;
};

/** Comprueba fuga exacta y familias entre particiones; no garantiza independencia semántica. */
export function validateCorpus(rows){
 if(!Array.isArray(rows)||!rows.length)throw new Error('Corpus vacío o inválido.');
 const families=new Map(),texts=new Set(),counts={train:new Set(),test:new Set()};
 for(const row of rows){
  if(!row||!['train','test'].includes(row.split)||!LABELS.includes(row.label)||typeof row.family!=='string'||!row.family.trim()||typeof row.text!=='string'||!row.text.trim()||row.text.length>120)throw new Error('Ejemplo inválido.');
  const text=normalize(row.text);if(texts.has(text))throw new Error('Texto duplicado entre ejemplos.');texts.add(text);
  const previous=families.get(row.family);if(previous&&previous!==row.split)throw new Error('Una familia está presente en ambas particiones.');families.set(row.family,row.split);counts[row.split].add(row.label);
 }
 if(counts.train.size!==LABELS.length||counts.test.size!==LABELS.length)throw new Error('Faltan clases en alguna partición.');
}

/** Naive Bayes multinomial sobre trigramas de caracteres binarios por ejemplo. */
export function train(rows){
 if(!Array.isArray(rows)||!rows.length)throw new Error('Faltan ejemplos.');
 const classes=Object.fromEntries(LABELS.map(label=>[label,{documents:0,total:0,counts:new Map()}])),vocabulary=new Set();
 for(const row of rows){
  if(!row||!LABELS.includes(row.label)||typeof row.text!=='string'||!row.text.trim()||row.text.length>120)throw new Error('Ejemplo de entrenamiento inválido.');
  const target=classes[row.label];target.documents++;
  for(const gram of features(row.text)){vocabulary.add(gram);target.counts.set(gram,(target.counts.get(gram)||0)+1);target.total++;}
 }
 if(LABELS.some(label=>!classes[label].documents))throw new Error('Falta una clase de entrenamiento.');
 return {classes,vocabulary,documents:rows.length};
}

/** Las puntuaciones normalizadas no están calibradas y no son probabilidades fiables. */
export function predict(model,text){
 if(typeof text!=='string'||!text.trim()||text.length>120)return {label:'none',score:0};
 const grams=[...features(text)].filter(gram=>model.vocabulary.has(gram));
 if(!grams.length)return {label:'none',score:0};
 const scores=LABELS.map(label=>{
  const item=model.classes[label];let score=Math.log(item.documents/model.documents);
  for(const gram of grams)score+=Math.log(((item.counts.get(gram)||0)+1)/(item.total+model.vocabulary.size));
  return score;
 });
 const highest=Math.max(...scores),weights=scores.map(value=>Math.exp(value-highest)),total=weights.reduce((a,b)=>a+b,0),index=scores.indexOf(highest);
 return {label:LABELS[index],score:weights[index]/total};
}

export function evaluate(model,rows){
 const matrix=Object.fromEntries(LABELS.map(expected=>[expected,Object.fromEntries(LABELS.map(actual=>[actual,0]))]));
 const families={};let correct=0,unsafe=0;
 for(const row of rows){
  const actual=predict(model,row.text).label;matrix[row.label][actual]++;if(actual===row.label)correct++;
  if(row.label==='none'&&actual!=='none')unsafe++;
  const family=families[row.family]??={total:0,correct:0,unsafe:0};family.total++;if(actual===row.label)family.correct++;if(row.label==='none'&&actual!=='none')family.unsafe++;
 }
 const none=rows.filter(row=>row.label==='none').length;
 return {total:rows.length,correct,accuracy:rows.length?correct/rows.length:0,none,unsafe,unsafeRate:none?unsafe/none:0,matrix,families};
}
