import {expect,test,type Page} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import AxeBuilder from '@axe-core/playwright';

async function start(page:Page){await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.getByText('Crear forma básica').click();}

test('crea formas locales con transparencia, historial y persistencia',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Persistencia de PNG generado comprobada en Chromium.');test.setTimeout(90000);await start(page);
 await page.getByLabel('Tipo de forma').selectOption('circle');await page.getByLabel('Color de forma').fill('#e03040');await page.getByRole('button',{name:'Crear forma y añadir'}).click();
 await expect(page.locator('.timeline-clip.image')).toContainText('forma-circulo.png');const image=page.getByRole('button',{name:'Seleccionar imagen forma-circulo.png'});await expect(image).toBeVisible();
 const pixels=await image.evaluate((img:HTMLImageElement)=>{const c=document.createElement('canvas');c.width=512;c.height=512;const ctx=c.getContext('2d')!;ctx.drawImage(img,0,0);return [Array.from(ctx.getImageData(0,0,1,1).data),Array.from(ctx.getImageData(256,256,1,1).data)];});expect(pixels).toEqual([[0,0,0,0],[224,48,64,255]]);
 const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();expect(audit.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(0);await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toContainText('forma-circulo.png');await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.timeline-clip.image')).toContainText('forma-circulo.png');await expect(image).toBeVisible();
});

test('exporta una forma sobre un fondo sin perder el color',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Comparación de PNG exportado en Chromium.');test.setTimeout(90000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await start(page);await page.getByLabel('Tipo de forma').selectOption('rectangle');await page.getByLabel('Color de forma').fill('#e03040');await page.getByRole('button',{name:'Crear forma y añadir'}).click();await expect(page.locator('.timeline-clip.image')).toContainText('forma-rectangulo.png');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('png');const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.getByRole('button',{name:'Exportar PNG'}).click()]);const encoded=(await readFile((await download.path())!)).toString('base64');const pixel=await page.evaluate(async data=>{const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d')!;ctx.drawImage(image,0,0);return Array.from(ctx.getImageData(Math.floor(c.width/2),Math.floor(c.height/2),1,1).data);},encoded);expect(pixel).toEqual([224,48,64,255]);
});

test('la forma se queda en la biblioteca si la pista de vídeo está bloqueada',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Pista bloqueada comprobada en Chromium.');await start(page);await page.getByRole('button',{name:/Bloquear Video 1/i}).first().click();await page.getByRole('button',{name:'Crear forma y añadir'}).click();await expect(page.getByRole('button',{name:'Añadir forma-rectangulo.png',exact:true})).toBeVisible();await expect(page.locator('.timeline-clip.image')).toHaveCount(0);await expect(page.getByText('Algún archivo quedó solo en la biblioteca:',{exact:false})).toBeVisible();
});

test('descarta una forma si el proyecto cambia durante su creación',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Lectura tardía simulada en Chromium.');await start(page);await page.evaluate(()=>{const original=HTMLCanvasElement.prototype.toBlob;HTMLCanvasElement.prototype.toBlob=function(callback,type,quality){original.call(this,blob=>{(window as unknown as {finishShape?:()=>void}).finishShape=()=>callback(blob);},type,quality);};});await page.getByRole('button',{name:'Crear forma y añadir'}).click();await expect(page.getByRole('button',{name:'Creando forma…'})).toBeDisabled();await expect.poll(()=>page.evaluate(()=>typeof (window as unknown as {finishShape?:()=>void}).finishShape)).toBe('function');await page.getByLabel('Color de fondo del proyecto').fill('#343434');await page.evaluate(()=>(window as unknown as {finishShape:()=>void}).finishShape());await expect(page.getByText('El proyecto cambió mientras se creaba la forma.')).toBeVisible();await expect(page.getByRole('button',{name:'Añadir forma-rectangulo.png',exact:true})).toHaveCount(0);await expect(page.locator('.timeline-clip.image')).toHaveCount(0);
});
