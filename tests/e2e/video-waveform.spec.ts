import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

test('analiza el audio de un vídeo sin modificar exportación, recortes ni original',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Comparación de muestras medida en Chromium.');test.setTimeout(120000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');
 await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/sync-flash.webm'));
 await page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true}).click();await expect(page.locator('.timeline-clip.video')).toBeVisible();
 async function output(){await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('wav');await page.getByLabel('Exportar solo un intervalo').check();await page.getByLabel('Inicio de exportación').fill('0');await page.getByLabel('Fin de exportación').fill('2');const [file]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.getByRole('button',{name:'Exportar WAV'}).click()]);return readFile((await file.path())!);}
 const before=await output(),shape=page.getByRole('img',{name:'Forma de onda de sync-flash.webm'});await expect(shape).toHaveCount(0);
 await page.getByRole('button',{name:'Analizar forma de onda de sync-flash.webm'}).click();await expect(page.getByText('Forma de onda analizada: sync-flash.webm')).toBeVisible({timeout:30000});await expect(shape).toBeVisible();
 const full=(await shape.locator('path').getAttribute('d'))??'';const marks=[...full.matchAll(/M([\d.]+) ([\d.]+)V([\d.]+)/g)].map(match=>({x:Number(match[1]),height:Number(match[3])-Number(match[2])}));expect(marks.length).toBeGreaterThan(400);expect(Math.max(...marks.filter(mark=>mark.x>165&&mark.x<200).map(mark=>mark.height))).toBeGreaterThan(10);expect(Math.max(...marks.filter(mark=>mark.x>300&&mark.x<400).map(mark=>mark.height))).toBeLessThan(2);
 expect((await output()).equals(before)).toBe(true);
 const trim=page.getByRole('button',{name:'Recortar inicio de sync-flash.webm'});await trim.focus();for(let i=0;i<15;i++)await trim.press('ArrowRight');const cropped=(await shape.locator('path').getAttribute('d'))??'';expect(cropped).not.toBe(full);
 await page.getByRole('button',{name:'Liberar forma de onda de sync-flash.webm'}).click();await expect(shape).toHaveCount(0);await expect(page.locator('.timeline-clip.video')).toBeVisible();
});

test('un vídeo sin pista de audio informa del resultado sin alterar el proyecto',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Caso de contenedor comprobado en Chromium.');
 await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/solo-video.webm'));await page.getByRole('button',{name:'Añadir solo-video.webm',exact:true}).click();
 await page.getByRole('button',{name:'Analizar forma de onda de solo-video.webm'}).click();await expect(page.getByText('No se pudo analizar la forma de onda de solo-video.webm; la exportación no cambia.')).toBeVisible({timeout:30000});await expect(page.getByRole('img',{name:'Forma de onda de solo-video.webm'})).toHaveCount(0);await expect(page.locator('.timeline-clip.video')).toBeVisible();
});


test('cancelar y recargar no conservan la onda temporal del vídeo',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Ciclo de caché comprobado en Chromium.');
 await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/sync-flash.webm'));await page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true}).click();
 const shape=page.getByRole('img',{name:'Forma de onda de sync-flash.webm'}),analyze=page.getByRole('button',{name:'Analizar forma de onda de sync-flash.webm'});await analyze.click();await page.getByRole('button',{name:'Cancelar análisis'}).click();await expect(shape).toHaveCount(0);await analyze.click();await expect(shape).toBeVisible({timeout:30000});await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.timeline-clip.video')).toBeVisible();await expect(shape).toHaveCount(0);await expect(analyze).toBeVisible();
});


test('vídeo con audio muestra onda o informa de incompatibilidad sin perder el clip',async({page,browserName})=>{
 const supported=await page.evaluate(()=>!!document.createElement('video').canPlayType('video/webm; codecs="vp8, opus"'));if(!supported)console.log('VIDEO_WAVEFORM_RESULT '+JSON.stringify({browserName,succeeded:false,reason:'VP8/Opus no anunciado'}));test.skip(!supported,'El navegador no anuncia VP8/Opus en WebM.');
 await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/sync-flash.webm'));await page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true}).click();await page.getByRole('button',{name:'Analizar forma de onda de sync-flash.webm'}).click();
 const ready=page.getByText('Forma de onda analizada: sync-flash.webm'),failure=page.getByText('No se pudo analizar la forma de onda de sync-flash.webm; la exportación no cambia.');await expect(ready.or(failure)).toBeVisible({timeout:30000});const succeeded=await ready.isVisible();console.log('VIDEO_WAVEFORM_RESULT '+JSON.stringify({browserName,succeeded}));if(browserName==='chromium')expect(succeeded).toBe(true);await expect(page.getByRole('img',{name:'Forma de onda de sync-flash.webm'})).toHaveCount(succeeded?1:0);await expect(page.locator('.timeline-clip.video')).toBeVisible();
});
