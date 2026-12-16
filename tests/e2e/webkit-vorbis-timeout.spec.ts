import {test,expect} from '@playwright/test';
import {resolve} from 'node:path';
import {decodeIndependentAudio,tone} from './helpers/independent-audio';

test('WebKit exporta Vorbis sin quedar bloqueado y conserva el tono',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Caso observado en WebKit automatizado.');test.setTimeout(90_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  test.skip(!(await page.evaluate(()=>!!document.createElement('video').canPlayType('video/webm; codecs="vp9,vorbis"'))),'El motor no anuncia VP9/Vorbis.');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/vp9-vorbis.webm'));
  await page.getByRole('button',{name:'Añadir vp9-vorbis.webm',exact:true}).click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:60_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const decoded=decodeIndependentAudio((await download.path())!);
  expect(tone(decoded.samples,decoded.rate,440)).toBeGreaterThan(.025);
});
