import {test,expect} from '@playwright/test';

test('carga el video incluido, permite editarlo y lo conserva tras recargar',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const supported=await page.evaluate(()=>!!document.createElement('video').canPlayType('video/webm; codecs="vp8"'));test.skip(!supported,'El navegador no declara soporte VP8 en WebM.');
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
 await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await expect(page.getByRole('status')).toContainText('listo para usar',{timeout:25_000});
 await page.getByRole('button',{name:'Añadir movimiento.webm',exact:true}).click();await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.locator('video.preview-media')).toBeVisible();
 await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('2');await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
 await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.getByRole('button',{name:'Añadir movimiento.webm',exact:true})).toBeVisible();
 await page.locator('.timeline-clip.video').click();await expect(page.locator('label').filter({hasText:'Duración'}).locator('input')).toHaveValue('2');
});
test('el video de prueba contiene fotogramas diferentes',async({page,browserName})=>{
 test.skip(browserName!=='chromium','La medición nativa de fotogramas se valida aquí en Chromium.');
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const different=await page.evaluate(async()=>{
  const response=await fetch('/demo/movimiento.webm'),url=URL.createObjectURL(await response.blob());
  try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((resolve,reject)=>{v.onloadeddata=()=>resolve();v.onerror=()=>reject(Error('No se pudo abrir'));});const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;const ctx=canvas.getContext('2d')!,images:Uint8ClampedArray[]=[];
   for(const t of [.2,2.2]){await new Promise<void>((resolve,reject)=>{v.onseeked=()=>resolve();v.onerror=()=>reject(Error('No se pudo buscar'));v.currentTime=t;});ctx.drawImage(v,0,0,160,90);images.push(ctx.getImageData(0,0,160,90).data);}
   let difference=0;for(let i=0;i<images[0].length;i+=4)difference+=Math.abs(images[0][i]-images[1][i])+Math.abs(images[0][i+1]-images[1][i+1])+Math.abs(images[0][i+2]-images[1][i+2]);return difference/(160*90*3);
  }finally{URL.revokeObjectURL(url);}
 });expect(different).toBeGreaterThan(5);
});
for(const undo of [false,true])test(`no importa el ejemplo si cambia${undo?' y se deshace':''} el proyecto durante la descarga local`,async({page})=>{
 let start!:()=>void,release!:()=>void;const started=new Promise<void>(resolve=>start=resolve),hold=new Promise<void>(resolve=>release=resolve);
 await page.route('**/demo/movimiento.webm',async route=>{start();await hold;await route.continue();});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const button=page.getByRole('button',{name:'Cargar video de prueba incluido'});await button.click();await started;await expect(page.getByRole('button',{name:'Cargando video de prueba…'})).toBeDisabled();
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();if(undo)await page.getByRole('button',{name:'Deshacer',exact:true}).click();release();
 await expect(page.getByRole('status')).toContainText('proyecto cambió');await expect(page.getByRole('button',{name:'Añadir movimiento.webm',exact:true})).toHaveCount(0);
});
test('informa si no se encuentra el video incluido',async({page})=>{
 await page.route('**/demo/movimiento.webm',route=>route.fulfill({status:404,body:'no existe'}));await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await expect(page.getByRole('status')).toContainText('No se pudo cargar el video de prueba');await expect(page.getByRole('button',{name:'Cargar video de prueba incluido'})).toBeEnabled();
});
