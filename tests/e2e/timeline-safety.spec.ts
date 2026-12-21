import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';

async function sample(page:Page) {
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  return JSON.parse(await readFile((await download.path())!,'utf8'));
}

test('rechaza abrir JSON con una duración extrema sin reemplazar el proyecto',async({page})=>{
  const p=await sample(page);p.clips[0].start=1e100;
  await page.locator('input[accept^=".json"]').setInputFiles({name:'extremo.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
  await expect(page.getByRole('status')).toContainText('24 horas');
  await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Un buen comienzo');
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});

test('rechaza una edición que rebasa el límite sin guardarla',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('.timeline-clip.image').click();
  const start=page.locator('label').filter({hasText:'Inicio'}).locator('input');await start.fill('86400');
  await expect(page.getByRole('status')).toContainText('24 horas');await expect(start).toHaveValue('0');
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await page.locator('.timeline-clip.image').click();await expect(start).toHaveValue('0');
});

test('admite el borde de 24 horas sin crear miles de marcas',async({page})=>{
  const p=await sample(page);p.clips[0].start=86392;
  await page.locator('input[accept^=".json"]').setInputFiles({name:'limite.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});
  await expect(page.getByRole('status')).toContainText('Proyecto abierto');
  expect(await page.locator('.ruler-mark').count()).toBeLessThanOrEqual(600);
  await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});

test('conserva y permite descargar un proyecto almacenado anterior que supera el límite',async({page})=>{
  const p=await sample(page);p.clips[0].start=90000;
  await page.evaluate((value)=>new Promise<void>((resolve,reject)=>{
    const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(value,'current');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};r.onerror=()=>reject(r.error);
  }),p);
  await page.reload();await expect(page.getByRole('alert')).toContainText('no se sobrescribirá');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar datos guardados sin validar (JSON)'}).click()]);
  const saved=JSON.parse(await readFile((await download.path())!,'utf8'));expect(saved).toEqual(p);
  await page.waitForTimeout(700);
  const stored=await page.evaluate(()=>new Promise<unknown>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,request=db.transaction('projects').objectStore('projects').get('current');request.onsuccess=()=>{resolve(request.result);db.close();};request.onerror=()=>reject(request.error);};r.onerror=()=>reject(r.error);}));
  expect(stored).toEqual(p);
});

test('rechaza una copia anterior de más de 24 horas sin modificar el proyecto actual',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);
  const raw=await readFile((await download.path())!);const size=raw.readUInt32LE(8),header=JSON.parse(raw.subarray(12,12+size).toString());
  header.project.clips[0].start=90000;const bytes=Buffer.from(JSON.stringify(header)),length=Buffer.alloc(4);length.writeUInt32LE(bytes.length);
  const modified=Buffer.concat([raw.subarray(0,8),length,bytes,raw.subarray(12+size)]);
  await page.locator('input[accept^=".rewindpack"]').setInputFiles({name:'largo.rewindpack',mimeType:'application/octet-stream',buffer:modified});
  await expect(page.getByRole('status')).toContainText('manifiesto inválido');
  await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Un buen comienzo');
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
});

for(const undo of [false,true])test(`descarta el arrastre de línea de tiempo si hay una edición${undo?' y se deshace':''}`,async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const clip=page.locator('.timeline-clip.image'),box=(await clip.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+90,box.y+box.height/2);
  await page.getByRole('button',{name:'+ Pista de audio'}).evaluate((button:HTMLButtonElement)=>button.click());
  if(undo)await page.getByRole('button',{name:'Deshacer',exact:true}).evaluate((button:HTMLButtonElement)=>button.click());
  await page.mouse.up();await expect(page.getByRole('status')).toContainText('cambió durante el arrastre');
  await clip.click();await expect(page.locator('label').filter({hasText:'Inicio'}).locator('input')).toHaveValue('0');
});
