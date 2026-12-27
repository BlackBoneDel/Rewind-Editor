import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';

for(const viewport of [{width:1440,height:900},{width:1024,height:768},{width:390,height:844},{width:320,height:568}]){
 test(`diseño contenido y controles visibles a ${viewport.width}px`,async({page})=>{
  await page.setViewportSize(viewport);await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20_000});
  const layout=await page.evaluate(()=>{
   const rect=(selector:string)=>document.querySelector(selector)!.getBoundingClientRect();
   const firstLabel=rect('.track-label'),firstRow=rect('.track-row'),button=rect('.topbar .export-button'),preview=rect('.preview-screen');
   return {page:document.documentElement.scrollWidth,width:innerWidth,buttonLeft:button.left,buttonRight:button.right,previewWidth:preview.width,labelY:firstLabel.top,rowY:firstRow.top};
  });
  expect(layout.page).toBe(layout.width);expect(layout.buttonLeft).toBeGreaterThanOrEqual(0);expect(layout.buttonRight).toBeLessThanOrEqual(viewport.width);expect(layout.previewWidth).toBeGreaterThan(80);expect(Math.abs(layout.labelY-layout.rowY)).toBeLessThan(1);
  await expect(page.getByRole('button',{name:'Exportar',exact:true})).toHaveCSS('white-space','nowrap');
  await expect(page.locator('.timecode')).toHaveCSS('font-variant-numeric',/slashed-zero/);
  expect(await page.evaluate(async()=>{await document.fonts.ready;return document.fonts.check('500 12px "IBM Plex Mono"');})).toBe(true);
  const resize=page.getByRole('separator',{name:'Ajustar altura de línea de tiempo'});await resize.focus();await expect(resize).toBeFocused();
  const focus=await resize.evaluate(element=>({style:getComputedStyle(element).outlineStyle,width:parseFloat(getComputedStyle(element).outlineWidth)}));expect(focus.style).not.toBe('none');expect(focus.width).toBeGreaterThanOrEqual(2);
 });
}

test('el título local y los metadatos públicos no exponen el nombre del proyecto',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20_000});await expect(page).toHaveTitle(/Un buen comienzo — Rewind/);
 await page.getByLabel('Nombre del proyecto').fill('Mi montaje local');await expect(page).toHaveTitle('Mi montaje local — Rewind');
 await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content','Rewind — tu historia, a tu manera');
 await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content','https://blackbonedel.github.io/Rewind-Editor/social-preview.png');
 const image=await page.request.get('/social-preview.png');expect(image.ok()).toBeTruthy();expect((await image.body()).subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
});

test('la carga mantiene la interfaz cubierta y bloqueada hasta disponer del medio',async({page})=>{
 let release!:()=>void,started!:()=>void;const blocked=new Promise<void>(resolve=>release=resolve),requested=new Promise<void>(resolve=>started=resolve);
 await page.route('**/demo/coast.jpg',async route=>{started();await blocked;await route.continue();});
 try{
  await page.goto('/?project=legacy',{waitUntil:'domcontentloaded'});await requested;
  await expect(page.getByRole('dialog',{name:'Protección del proyecto'})).toBeVisible();await expect(page.locator('.app')).toHaveAttribute('aria-busy','true');
  await expect(page.locator('header.topbar')).toHaveAttribute('inert','');await expect(page.locator('main.workspace')).toHaveAttribute('inert','');
  expect(await page.locator('.lock-overlay').evaluate(element=>getComputedStyle(element).backgroundColor)).toBe('rgb(17, 19, 21)');
 }finally{release();}
 await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20_000});await expect(page.locator('.app')).toHaveAttribute('aria-busy','false');await expect(page.locator('.preview-media')).toBeVisible();
});

test('un medio ausente explica el problema sin depender del color',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20_000});
 const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
 const project=JSON.parse(await readFile((await download.path())!,'utf8'));project.assets[0].id='missing-image';project.assets[0].demo=false;project.clips[0].assetId='missing-image';
 await page.locator('input[accept^=".json"]').setInputFiles({name:'missing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
 await expect(page.locator('.asset-info').getByText('Falta el archivo de imagen')).toBeVisible();await expect(page.getByRole('img',{name:'Falta el archivo de imagen'})).toHaveCount(1);
 await page.locator('.timeline-clip.image').click();await expect(page.locator('.missing-notice')).toContainText('Falta el archivo de imagen');await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
});
