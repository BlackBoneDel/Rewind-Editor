import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';

test('rechaza apariencia de texto dañada sin sustituir ni sobrescribir el proyecto',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const name=page.getByRole('textbox',{name:'Nombre del proyecto'});await name.fill('Proyecto conservado');await expect(page.locator('.saved')).toContainText('Guardado');
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);const original=JSON.parse(await readFile((await file.path())!,'utf8'));
 for(const [field,value] of [['fontSize',0],['fontSize','54'],['color',42]] as const){
  const damaged=structuredClone(original);damaged.name='No sustituir';damaged.clips.find((c:{kind:string})=>c.kind==='text')[field]=value;
  await page.locator('input[accept^=".json"]').setInputFiles({name:`invalido-${field}.json`,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(damaged))});
  await expect(page.getByRole('status')).toContainText('no es un proyecto Rewind válido');await expect(name).toHaveValue('Proyecto conservado');await expect(page.locator('.timeline-clip')).toHaveCount(2);
 }
 await page.reload();await expect(name).toHaveValue('Proyecto conservado');await expect(page.locator('.timeline-clip')).toHaveCount(2);
});

test('protege un proyecto guardado con tamaño de texto inválido',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.evaluate(()=>new Promise<void>((resolve,reject)=>{const open=indexedDB.open('rewind-editor',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,tx=db.transaction('projects','readwrite'),store=tx.objectStore('projects'),get=store.get('current');get.onsuccess=()=>{const project=get.result;project.clips.find((c:{kind:string})=>c.kind==='text').fontSize=0;store.put(project,'current');};tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};}));
 await page.reload();await expect(page.getByRole('alert')).toContainText('no se sobrescribirá');
 const size=await page.evaluate(()=>new Promise<number>((resolve,reject)=>{const open=indexedDB.open('rewind-editor',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,get=db.transaction('projects').objectStore('projects').get('current');get.onsuccess=()=>{resolve(get.result.clips.find((c:{kind:string})=>c.kind==='text').fontSize);db.close();};get.onerror=()=>reject(get.error);};}));expect(size).toBe(0);
});
