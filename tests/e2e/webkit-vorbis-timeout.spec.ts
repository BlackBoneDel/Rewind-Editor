import {test,expect} from '@playwright/test';
import {resolve} from 'node:path';

test('WebKit informa cuando el decodificador Vorbis se queda bloqueado',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Caso observado en WebKit automatizado.');test.setTimeout(60_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/');await expect(page.locator('.saved')).toContainText('Guardado');
  test.skip(!(await page.evaluate(()=>!!document.createElement('video').canPlayType('video/webm; codecs="vp9,vorbis"'))),'El motor no anuncia VP9/Vorbis.');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Nuevo proyecto'}).click();
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/vp9-vorbis.webm'));
  await page.getByRole('button',{name:'Añadir vp9-vorbis.webm',exact:true}).click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  let downloaded=false;page.on('download',()=>{downloaded=true;});
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await expect(page.getByRole('dialog').getByRole('status')).toContainText('La decodificación de audio tardó demasiado',{timeout:35_000});
  await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();expect(downloaded).toBe(false);
});
