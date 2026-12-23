import {expect,test} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('inspecciona JSON local sin importar, leer rutas ni modificar proyectos',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Privacidad y accesibilidad medidas en Chromium.');
 const external:string[]=[];page.on('request',request=>{const url=new URL(request.url());if(['http:','https:'].includes(url.protocol)&&!['127.0.0.1','localhost'].includes(url.hostname))external.push(url.origin);});
 await page.goto('/');await page.getByLabel('Nombre del proyecto').fill('Proyecto conservado');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Volver a proyectos'}).click();const project=page.getByRole('link',{name:'Abrir proyecto Proyecto conservado'});await expect(project).toBeVisible();
 await page.getByText('Inspeccionar JSON de Concat (solo lectura)').click();const input=page.getByLabel('Elegir JSON de Concat (máximo 2 MiB)');const value={'concat-project':1,media:{m1:{path:'https://ejemplo.invalid/privado.mp4'}},sequences:{s1:{frame:{rate:{num:30000,den:1001}}}},lanes:{l1:{}},items:{c1:{}},needs:['future'],unrecognized:{}};await expect(input).toHaveAttribute('accept',/\.concat/);await input.setInputFiles({name:'project.concat',mimeType:'application/octet-stream',buffer:Buffer.from(JSON.stringify(value))});
 const inspector=page.getByRole('region',{name:'Inspección de Concat'});await expect(inspector).toContainText('Inspección superficial terminada.');await expect(inspector).toContainText('Medios: 1');await expect(inspector).toContainText('Secuencias con tasa fraccionaria explícita: 1');await expect(inspector).toContainText('Campos superiores no reconocidos: 1');await expect(inspector).not.toContainText('ejemplo.invalid');await expect(project).toBeVisible();expect(external).toEqual([]);
 const result=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
 await page.getByRole('button',{name:'Borrar informe'}).click();await expect(inspector).not.toContainText('Medios: 1');await page.reload();await expect(project).toBeVisible();
});

test('rechaza JSON inválido o demasiado grande sin crear proyectos',async({page})=>{
 await page.goto('/');await page.getByText('Inspeccionar JSON de Concat (solo lectura)').click();const input=page.getByLabel('Elegir JSON de Concat (máximo 2 MiB)'),inspector=page.getByRole('region',{name:'Inspección de Concat'});await input.setInputFiles({name:'roto.json',mimeType:'application/json',buffer:Buffer.from('{')});await expect(inspector).toContainText('no es JSON válido');await input.setInputFiles({name:'grande.json',mimeType:'application/json',buffer:Buffer.alloc(2*1024*1024+1,32)});await expect(inspector).toContainText('hasta 2 MiB');await expect(page.getByRole('link',{name:/Abrir proyecto/})).toHaveCount(0);
});

test('descarta un resultado anterior que termina después de otra selección',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Lectura tardía simulada en Chromium.');
 await page.addInitScript(()=>{const native=Blob.prototype.arrayBuffer;Blob.prototype.arrayBuffer=function(){if(this instanceof File&&this.name==='lento.json')return new Promise(resolve=>{(window as unknown as {finishConcat:()=>void}).finishConcat=()=>{void native.call(this).then(resolve);};});return native.call(this);};});
 await page.goto('/');await page.getByText('Inspeccionar JSON de Concat (solo lectura)').click();const input=page.getByLabel('Elegir JSON de Concat (máximo 2 MiB)'),inspector=page.getByRole('region',{name:'Inspección de Concat'});await input.setInputFiles({name:'lento.json',mimeType:'application/json',buffer:Buffer.from('{"concat-project":1,"items":{"x":{}}}')});await expect(inspector).toContainText('Leyendo el JSON local');await input.setInputFiles({name:'rápido.json',mimeType:'application/json',buffer:Buffer.from('{"concat-project":1,"items":{}}')});await expect(inspector).toContainText('Elementos: 0');await page.evaluate(()=>(window as unknown as {finishConcat:()=>void}).finishConcat());await expect(inspector).toContainText('Elementos: 0');
});
