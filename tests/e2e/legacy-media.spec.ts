import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

for(const fallback of [false,true]) test(`proyecto local antiguo exige vinculación y permite recuperar bytes (${fallback?'IndexedDB':'OPFS'})`,async({page})=>{
  if(fallback)await page.addInitScript(()=>Object.defineProperty(StorageManager.prototype,'getDirectory',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await page.getByRole('button',{name:'Añadir coast.jpg',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);await expect(page.locator('.saved')).toContainText('Guardado');
  await page.evaluate(()=>new Promise<void>((ok,fail)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('projects','readwrite'),store=tx.objectStore('projects'),req=store.get('current');req.onsuccess=()=>{const p=req.result;delete p.assets.find((a:{name:string})=>a.name==='coast.jpg').sha256;store.put(p,'current');};tx.oncomplete=()=>{db.close();ok();};tx.onabort=()=>fail(tx.error);};r.onerror=()=>fail(r.error);}));
  await page.reload();await expect(page.getByRole('status')).toContainText('medios antiguos no tienen huella');
  await expect(page.locator('.timeline-clip.image')).toHaveCount(2);await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toHaveCount(0);
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar archivo local sin verificar de coast.jpg'}).click()]);
  expect(download.suggestedFilename()).toBe('sin-verificar-coast.jpg');const bytes=await readFile((await download.path())!);expect(bytes).toEqual(await readFile(resolve('public/demo/coast.jpg')));
  await expect(page.getByRole('status')).toContainText('Comprueba su contenido');
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await chooser.setFiles({name:'coast.jpg',mimeType:'image/jpeg',buffer:bytes});
  await expect(page.getByRole('status')).toContainText('Archivo vinculado');await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
});
