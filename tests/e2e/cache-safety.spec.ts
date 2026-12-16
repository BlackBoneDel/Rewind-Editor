import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

async function projectWithVideo(page:Page) {
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  test.skip(!(await page.evaluate(()=>!!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"'))),'El navegador no anuncia soporte de H.264/AAC.');
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/h264-aac.mp4'));
  await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  return JSON.parse(await readFile((await download.path())!,'utf8'));
}
async function open(page:Page,project:unknown){await page.locator('input[accept^=".json"]').setInputFiles({name:'conflicto.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});}

test('rechaza un JSON que intenta convertir un medio local en ejemplo con el mismo ID',async({page})=>{
  const p=await projectWithVideo(page);const asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');asset.demo=true;p.name='No debe aplicarse';
  await open(page,p);await expect(page.getByRole('status')).toContainText('ya corresponde a otro medio');
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Un buen comienzo');
  await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('protege IDs de proyectos anteriores aun después de crear otro proyecto',async({page})=>{
  const p=await projectWithVideo(page);const asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');asset.demo=true;
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await expect(page.locator('.timeline-clip')).toHaveCount(0);await open(page,p);
  await expect(page.getByRole('status')).toContainText('ya corresponde a otro medio');await expect(page.locator('.timeline-clip')).toHaveCount(0);
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('rechaza reutilizar el ID de un vídeo como audio sin sustituir el actual',async({page})=>{
  const p=await projectWithVideo(page);const asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');asset.kind='audio';p.name='No debe aplicarse';
  await open(page,p);await expect(page.getByRole('status')).toContainText('ya corresponde a otro medio');
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Un buen comienzo');
  await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('abrir un JSON compatible reutiliza la URL existente y permite deshacer',async({page})=>{
  const p=await projectWithVideo(page);
  const image=page.locator('.asset-card').filter({hasText:'Costa dorada.jpg'}).locator('img');const original=await image.getAttribute('src');
  p.name='Segunda versión';await open(page,p);await expect(page.getByRole('status')).toContainText('Proyecto abierto');
  await expect(image).toHaveAttribute('src',original!);await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Un buen comienzo');await expect(image).toHaveAttribute('src',original!);
});

async function forceUuid(page:Page,id:string){await page.evaluate((id)=>{Object.defineProperty(crypto,'randomUUID',{configurable:true,value:()=>id});},id);}

test('no sobrescribe medios del historial si un UUID de importación colisiona',async({page})=>{
  const p=await projectWithVideo(page);const old=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4').id;
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.timeline-clip')).toHaveCount(0);
  await forceUuid(page,old);await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));
  await expect(page.getByRole('status')).toContainText('identificador seguro');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('no sobrescribe medios del historial si un UUID de relocalización colisiona',async({page})=>{
  const p=await projectWithVideo(page);const original=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');const old=original.id;
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  p.assets=[{...original,id:'ausente'}];p.clips=[];await open(page,p);await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await forceUuid(page,old);const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await chooser.setFiles(resolve('tests/fixtures/h264-aac.mp4'));
  await expect(page.getByRole('status')).toContainText('identificador seguro');await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await page.getByRole('button',{name:'Medios',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('la restauración no usa un UUID reservado por el historial',async({page})=>{
  const p=await projectWithVideo(page);const old=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4').id;
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));
  await page.getByRole('button',{name:'Audio',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir tono.wav',exact:true})).toBeVisible();
  const [backup]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.timeline-clip')).toHaveCount(0);
  await forceUuid(page,old);await page.locator('input[accept^=".rewindpack"]').setInputFiles((await backup.path())!);
  await expect(page.getByRole('status')).toContainText('identificador duplicado');await expect(page.locator('.timeline-clip')).toHaveCount(0);
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByRole('button',{name:'Añadir tono.wav',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await page.getByRole('button',{name:'Medios',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('JSON antiguo no vincula un medio persistente sin huella y permite vincularlo explícitamente',async({page})=>{
  const p=await projectWithVideo(page), asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');delete asset.sha256;p.assets=[asset];p.clips=[];
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');
  await open(page,p);await expect(page.getByRole('status')).toContainText('no pudieron verificarse');await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await chooser.setFiles(resolve('tests/fixtures/h264-aac.mp4'));
  await expect(page.getByRole('status')).toContainText('Archivo vinculado');await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('JSON con huella incorrecta no vincula por coincidencia de ID tras recargar',async({page})=>{
  const p=await projectWithVideo(page),asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');asset.sha256='0'.repeat(64);p.assets=[asset];p.clips=[];
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');
  await open(page,p);await expect(page.getByRole('status')).toContainText('no pudieron verificarse');await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
});

test('JSON con huella correcta recupera el medio persistente tras recargar',async({page})=>{
  const p=await projectWithVideo(page);p.assets=[p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4')];p.clips=[];
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');
  await open(page,p);await expect(page.getByRole('status')).toContainText('Proyecto abierto');await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

for(const fallback of [false,true])test(`importación no sobrescribe ID persistente después de recargar (${fallback?'IndexedDB':'OPFS'})`,async({page})=>{
  if(fallback)await page.addInitScript(()=>Object.defineProperty(StorageManager.prototype,'getDirectory',{value:undefined,configurable:true}));
  const p=await projectWithVideo(page),asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');p.assets=[asset];p.clips=[];
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');
  await forceUuid(page,asset.id);await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('status')).toContainText('identificador seguro');
  await open(page,p);await expect(page.getByRole('status')).toContainText('Proyecto abierto');await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});

test('un medio persistente alterado no se carga al reiniciar el proyecto',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(StorageManager.prototype,'getDirectory',{value:undefined,configurable:true}));
  const p=await projectWithVideo(page),asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');
  await page.evaluate((id)=>new Promise<void>((ok,fail)=>{const request=indexedDB.open('rewind-editor',1);request.onsuccess=()=>{const db=request.result,tx=db.transaction('assets','readwrite');tx.objectStore('assets').put({format:'rewind-binary-asset-v1',type:'video/mp4',size:16,chunks:[new TextEncoder().encode('archivo alterado').buffer]},id);tx.oncomplete=()=>{db.close();ok();};tx.onabort=()=>fail(tx.error);};request.onerror=()=>fail(request.error);}),asset.id);
  await page.reload();
  const videoCard=page.locator('.asset-card').filter({hasText:'h264-aac.mp4'});
  await expect(videoCard.getByRole('button',{name:'Vincular',exact:true})).toBeVisible();
  await expect(videoCard.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toHaveCount(0);
});

for(const fallback of [false,true])test(`restauración no elimina medio previo si el ID generado ya existe (${fallback?'IndexedDB':'OPFS'})`,async({page})=>{
  if(fallback)await page.addInitScript(()=>Object.defineProperty(StorageManager.prototype,'getDirectory',{value:undefined,configurable:true}));
  const p=await projectWithVideo(page),asset=p.assets.find((a:{name:string})=>a.name==='h264-aac.mp4');p.assets=[asset];p.clips=[];
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();const [backup]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');
  await forceUuid(page,asset.id);await page.locator('input[accept^=".rewindpack"]').setInputFiles((await backup.path())!);await expect(page.getByRole('status')).toContainText('identificador seguro');
  await open(page,p);await expect(page.getByRole('status')).toContainText('Proyecto abierto');await expect(page.getByRole('button',{name:'Añadir h264-aac.mp4',exact:true})).toBeVisible();
});
