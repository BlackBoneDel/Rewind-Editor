import { expect, test } from '@playwright/test';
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
