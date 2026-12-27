import {expect,test} from '@playwright/test';
import {resolve} from 'node:path';

test.use({hasTouch:true});

for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390}]){
 test(`controles móviles accesibles en ${viewport.width} × ${viewport.height}`,async({page})=>{
  await page.setViewportSize(viewport);await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
  const nav=page.getByRole('navigation',{name:'Navegación del editor móvil'});await expect(nav).toBeVisible();
  for(const label of ['Inicio de proyectos','Biblioteca móvil','Importar medios al proyecto','Ajustes del clip']){
   const button=nav.getByRole('button',{name:label});await expect(button).toBeVisible();const box=await button.boundingBox();expect(box!.width).toBeGreaterThanOrEqual(44);expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,screen:document.querySelector('.preview-screen')!.getBoundingClientRect().toJSON()}));
  expect(geometry.width).toBe(viewport.width);expect(geometry.height).toBe(viewport.height);expect(geometry.screen.width).toBeGreaterThan(80);expect(geometry.screen.height).toBeGreaterThan(40);
  await nav.getByRole('button',{name:'Biblioteca móvil'}).tap();await expect(page.locator('.library')).toBeVisible();await expect(nav.getByRole('button',{name:'Biblioteca móvil'})).toHaveAttribute('aria-pressed','true');
  await nav.getByRole('button',{name:'Ajustes del clip'}).tap();await expect(page.locator('.inspector')).toBeVisible();await expect(page.locator('.library')).toHaveCount(0);
  await nav.getByRole('button',{name:'Ajustes del clip'}).tap();await expect(page.locator('.inspector')).toHaveCount(0);
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await expect(page.getByRole('dialog',{name:'Exportar video'})).toBeVisible();await expect(nav).toHaveAttribute('inert','');await page.getByRole('button',{name:'Cancelar',exact:true}).click();await expect(nav).not.toHaveAttribute('inert','');
 });
}

test('importar y volver a proyectos desde la navegación móvil',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar medios al proyecto'}).tap()]);await picker.setFiles(resolve('public/demo/coast.jpg'));
 await expect(page.locator('.timeline-clip.image')).toHaveCount(2,{timeout:20000});await expect(page.locator('.saved')).toContainText('Guardado',{timeout:20000});
 await page.getByRole('button',{name:'Inicio de proyectos'}).click();await expect(page.getByRole('heading',{name:'Nuevo proyecto'})).toBeVisible();
 await page.getByText('Añadir Rewind a la pantalla de inicio').click();await expect(page.getByText(/La app instalada puede tener almacenamiento separado/)).toBeVisible();
});

test('el manifiesto, los iconos y los metadatos de instalación son coherentes',async({page})=>{
 await page.goto('/');const link=page.locator('link[rel="manifest"]');const manifestURL=await link.evaluate((el:HTMLLinkElement)=>el.href);const response=await page.request.get(manifestURL);expect(response.ok()).toBeTruthy();const manifest=await response.json();
 expect(manifest.display).toBe('standalone');expect(manifest.id).toBeUndefined();expect(new URL(manifest.start_url,manifestURL).href).toBe(new URL('./',manifestURL).href);expect(new URL(manifest.scope,manifestURL).href).toBe(new URL('./',manifestURL).href);
 for(const size of [192,512]){const icon=manifest.icons.find((i:{sizes:string;purpose:string})=>i.sizes===`${size}x${size}`&&i.purpose==='any');expect(icon).toBeTruthy();const result=await page.request.get(new URL(icon.src,manifestURL).href);const bytes=await result.body();expect(result.ok()).toBeTruthy();expect(bytes.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');expect(bytes.readUInt32BE(16)).toBe(size);expect(bytes.readUInt32BE(20)).toBe(size);}
 expect(manifest.icons.some((i:{purpose:string;sizes:string})=>i.purpose==='maskable'&&i.sizes==='512x512')).toBe(true);await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute('href','./icons/rewind-180.png');await expect(page.locator('meta[name="viewport"]')).toHaveAttribute('content',/viewport-fit=cover/);
});

test('el flujo táctil permite buscar, dividir, deshacer y exportar PNG',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 await page.setViewportSize({width:390,height:844});await page.goto('/?project=legacy');await expect(page.locator('.lock-overlay')).toHaveCount(0,{timeout:20000});
 const image=page.locator('.timeline-clip.image');await image.tap();await page.locator('.ruler').tap({position:{x:140,y:16}});
 await page.getByRole('button',{name:'Dividir clip en el cabezal (C)'}).tap();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
 await page.getByRole('button',{name:'Deshacer',exact:true}).tap();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
 await page.getByRole('button',{name:'Exportar',exact:true}).tap();await page.getByLabel('Formato').selectOption('png');const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar PNG'}).tap()]);expect(download.suggestedFilename()).toMatch(/\.png$/i);
});
