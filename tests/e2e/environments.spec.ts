import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';

for(const device of [{name:'escritorio',width:1440,height:900},{name:'tableta',width:768,height:1024},{name:'móvil',width:390,height:844}]){
  test(`interfaz y exportación accesibles en viewport ${device.name}`,async({page})=>{
    await page.setViewportSize({width:device.width,height:device.height});await page.goto('/?project=legacy');
    await expect(page.locator('.preview-media')).toBeVisible();
    await expect(page.getByRole('button',{name:'Exportar',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Exportar',exact:true}).click();await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeVisible();
    await page.getByRole('button',{name:'Cancelar',exact:true}).click();
    const size=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));expect(size.scroll).toBeLessThanOrEqual(size.width);
    if(device.name==='móvil'){
      await page.getByRole('button',{name:'Abrir biblioteca'}).click();await expect(page.getByRole('button',{name:'Importar archivos'})).toBeVisible();
      await page.getByRole('button',{name:'Contraer biblioteca'}).click();await page.getByRole('button',{name:'Abrir inspector'}).click();await expect(page.getByRole('button',{name:'Color',exact:true})).toBeVisible();
    }
  });
}

test('guarda e importa medios con IndexedDB cuando OPFS no está disponible',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(StorageManager.prototype,'getDirectory',{value:undefined,configurable:true});});
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').nth(0).setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('status')).toContainText('listo para usar');
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Añadir coast.jpg',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
});

test('avisa si el navegador no tiene WebCodecs',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(window,'VideoEncoder',{value:undefined,configurable:true});Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});});
  await page.goto('/?project=legacy');await expect(page.locator('.preview-media')).toBeVisible();
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await expect(page.getByRole('status')).toContainText('WebCodecs no está disponible');
});
