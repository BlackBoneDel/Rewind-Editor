import { test, expect } from '@playwright/test';

test('rechaza fragmentos dispersos en IndexedDB real y conserva los datos',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(navigator.storage,'getDirectory',{value:undefined,configurable:true});});
  await page.goto('/');
  const result=await page.evaluate(async()=>{
    const modulePath='/src/lib/storage.ts';
    const storage=await import(/* @vite-ignore */ modulePath);
    await storage.loadAsset('no-existe');
    const chunks=[new ArrayBuffer(1024*1024),new ArrayBuffer(1)];delete chunks[0];
    const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
    try{
      await new Promise<void>((resolve,reject)=>{const tx=db.transaction('assets','readwrite');tx.objectStore('assets').add({format:'rewind-binary-asset-v1',type:'video/webm',size:1024*1024+1,chunks},'dañado');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);});
      let error='';try{await storage.loadAsset('dañado');}catch(e){error=String(e);}
      const stillStored=await new Promise<boolean>((resolve,reject)=>{const req=db.transaction('assets').objectStore('assets').get('dañado');req.onsuccess=()=>resolve(req.result!==undefined && !(0 in req.result.chunks));req.onerror=()=>reject(req.error);});
      return {error,stillStored};
    }finally{db.close();}
  });
  expect(result.error).toContain('El medio local guardado no es válido');expect(result.stillStored).toBe(true);
});
import { resolve } from 'node:path';

test('recupera un medio tras recargar cuando IndexedDB rechaza Blob', async ({page}) => {
  await page.addInitScript(() => {
    Object.defineProperty(StorageManager.prototype, 'getDirectory', {value:undefined, configurable:true});
    const add=IDBObjectStore.prototype.add;
    IDBObjectStore.prototype.add=function(value:unknown,key?:IDBValidKey){
      if(this.name==='assets' && value instanceof Blob) throw new DOMException('Error preparing Blob/File data to be stored in object store','UnknownError');
      return add.call(this,value,key);
    };
  });
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await expect(page.getByRole('status')).toContainText('está listo para usar');
  await expect(page.locator('.saved')).toContainText('Guardado');
  await page.reload();
  const card=page.locator('.asset-card').filter({hasText:'coast.jpg'});
  await expect(card.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await expect(card.locator('img')).toBeVisible();
  await expect(card.locator('img')).toHaveJSProperty('naturalWidth', 1672);
});
