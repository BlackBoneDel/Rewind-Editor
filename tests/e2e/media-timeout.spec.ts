import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';

test('recupera la importación si el navegador no entrega metadatos ni error', async ({ page }) => {
  await page.addInitScript(() => {
    const create = document.createElement.bind(document);
    let blockNextMedia = true;
    document.createElement = function (...args: Parameters<Document['createElement']>) {
      const element = create(...args);
      if (blockNextMedia && (args[0] === 'video' || args[0] === 'audio')) {
        blockNextMedia = false;
        // Simula un elemento que nunca termina de cargar, sin depender de un códec real.
        Object.defineProperty(element, 'src', { configurable: true, set() {} });
      }
      return element;
    } as typeof document.createElement;
    const original = window.setTimeout.bind(window);
    (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout = false;
    window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
      if (delay === 15000 && (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout) {
        (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout = false;
        return original(handler, 30, ...args);
      }
      return original(handler, delay, ...args);
    }) as typeof window.setTimeout;
  });
  await page.goto('/?project=legacy');
  await expect(page.locator('.saved')).toContainText('Guardado');
  await page.evaluate(() => { (window as unknown as { shortenMetadataTimeout: boolean }).shortenMetadataTimeout = true; });
  const input = page.locator('input[type=file]').first();
  await input.setInputFiles({ name: 'atascado.webm', mimeType: 'video/webm', buffer: Buffer.from('no metadata') });
  await expect(page.locator('.toast[role=status]')).toContainText('La lectura de atascado.webm tardó demasiado');
  await expect(page.getByRole('button', { name: 'Añadir atascado.webm', exact: true })).toHaveCount(0);
  await input.setInputFiles(resolve('tests/fixtures/tono.wav'));
  await expect(page.locator('.toast[role=status]')).toContainText('“tono.wav” está listo para usar.', { timeout: 30000 });
  await page.getByRole('button', { name: 'Audio', exact: true }).first().click();
  await expect(page.getByRole('button', { name: 'Añadir tono.wav', exact: true })).toBeVisible();
});

test('rechaza la imagen si el decodificador no responde y libera el bitmap tardío',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Decodificador demorado simulado en Chromium.');await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.evaluate(()=>{const native=window.createImageBitmap;let first=true;(window as any).bitmapClosed=false;window.createImageBitmap=((...args:Parameters<typeof createImageBitmap>)=>{if(!first)return native(...args);first=false;return new Promise(resolve=>{(window as any).releaseImportedBitmap=()=>resolve({width:20,height:20,close(){(window as any).bitmapClosed=true;}} as ImageBitmap);});}) as typeof createImageBitmap;const timeout=window.setTimeout.bind(window);let shortened=false;window.setTimeout=((handler:TimerHandler,delay?:number,...args:unknown[])=>{if(delay===15000&&!shortened){shortened=true;return timeout(handler,30,...args);}return timeout(handler,delay,...args);}) as typeof window.setTimeout;});
 const input=page.locator('input[type=file]').first();await input.setInputFiles(resolve('tests/fixtures/astronaut.png'));await expect(page.locator('.toast[role=status]')).toContainText('imagen tardó demasiado',{timeout:5000});await expect(page.getByRole('button',{name:'Añadir astronaut.png',exact:true})).toHaveCount(0);await page.evaluate(()=>(window as any).releaseImportedBitmap());await expect.poll(()=>page.evaluate(()=>(window as any).bitmapClosed)).toBe(true);await input.setInputFiles(resolve('tests/fixtures/tono.wav'));await expect(page.locator('.toast[role=status]')).toContainText('“tono.wav” está listo para usar.',{timeout:30000});
});

test('recupera la importación si se bloquea la lectura de verificación del archivo',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Lectura demorada simulada en Chromium.');await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.evaluate(()=>{const stream=Blob.prototype.stream,timeout=window.setTimeout.bind(window);let block=true,shorten=false;(window as any).hashReadCancelled=false;Blob.prototype.stream=function(){if(block&&this.type==='image/png'&&this.size){block=false;shorten=true;return new ReadableStream({cancel(){(window as any).hashReadCancelled=true;}});}return stream.call(this);};window.setTimeout=((handler:TimerHandler,delay?:number,...args:unknown[])=>{if(delay===30000&&shorten){shorten=false;return timeout(handler,30,...args);}return timeout(handler,delay,...args);}) as typeof window.setTimeout;});
 const input=page.locator('input[type=file]').first();await input.setInputFiles(resolve('tests/fixtures/astronaut.png'));await expect(page.locator('.toast[role=status]')).toContainText('lectura del archivo tardó demasiado',{timeout:5000});await expect.poll(()=>page.evaluate(()=>(window as any).hashReadCancelled)).toBe(true);await expect(page.getByRole('button',{name:'Añadir astronaut.png',exact:true})).toHaveCount(0);await input.setInputFiles(resolve('tests/fixtures/tono.wav'));await expect(page.locator('.toast[role=status]')).toContainText('“tono.wav” está listo para usar.',{timeout:30000});
});

test('espera si los metadatos llegan antes de la duración finita',async({page})=>{
 await page.addInitScript(()=>{
  const create=document.createElement.bind(document);let first=true;
  document.createElement=function(...args:Parameters<Document['createElement']>){
   const element=create(...args);
   if(first&&args[0]==='audio'){
    first=false;const media=element as HTMLAudioElement;
    media.addEventListener('loadedmetadata',()=>{
     Object.defineProperty(media,'duration',{configurable:true,value:Infinity});
     setTimeout(()=>{delete (media as unknown as {duration?:number}).duration;media.dispatchEvent(new Event('durationchange'));},100);
    },{once:true});
   }
   return element;
  } as typeof document.createElement;
 });
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));
 await expect(page.locator('.toast[role=status]')).toContainText('“tono.wav” está listo para usar.',{timeout:30000});
 await page.getByRole('button',{name:'Audio',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir tono.wav',exact:true})).toBeVisible();
});
