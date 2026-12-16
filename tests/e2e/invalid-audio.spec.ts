import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

test('no exporta silenciosamente un archivo de audio que no contiene pista de audio',async({page})=>{
  test.setTimeout(90_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const supports=await page.evaluate(async()=>{if(typeof VideoEncoder==='undefined')return false;
    if(typeof AudioEncoder!=='undefined')try{await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});}catch{/* el vídeo silencioso no requiere Opus */}for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)return true;}catch{/* siguiente */}return false;});
  test.skip(!supports,'Este navegador no ofrece VP8/VP9 para la prueba.');
  await page.locator('input[type=file]').first().setInputFiles({name:'sin-pista.webm',mimeType:'audio/webm',buffer:await readFile(resolve('tests/fixtures/solo-video.webm'))});
  const notice=page.locator('.toast[role=status]');await expect(notice).toContainText(/está listo para usar|El navegador no puede abrir|No se pudo determinar la duración/, {timeout:30_000});
  await page.getByRole('button',{name:'Audio',exact:true}).first().click();
  if(!((await notice.innerText()).includes('está listo para usar'))){await expect(page.getByRole('button',{name:'Añadir sin-pista.webm',exact:true})).toHaveCount(0);return;}
  await expect(page.getByRole('button',{name:'Añadir sin-pista.webm',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Añadir sin-pista.webm',exact:true}).click();
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await expect(page.getByRole('status')).toContainText('No se encontró una pista de audio', {timeout:45_000});
  await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();
});
