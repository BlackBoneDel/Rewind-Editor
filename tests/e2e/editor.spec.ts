import { test, expect, type Page } from '@playwright/test';

async function openEditor(page:Page) {
  await page.goto('/?project=legacy');
  await expect(page.locator('.preview-media')).toBeVisible();
  await expect(page.locator('.saved')).toContainText('Guardado');
}
async function removeExampleTitle(page:Page) {
  await page.locator('.timeline-clip.text').click();
  await page.getByRole('button',{name:'Eliminar clip'}).click();
  await page.locator('.timeline-clip.image').click();
}

test('recorta arrastrando y deshace la operación', async ({page})=>{
  await openEditor(page);
  await page.locator('.timeline-clip.image').click();
  const handle=page.getByRole('button',{name:'Recortar final de Costa dorada.jpg'});
  const box=(await handle.boundingBox())!;
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
  await page.mouse.down();await page.mouse.move(box.x+box.width/2-140,box.y+box.height/2,{steps:8});await page.mouse.up();
  const duration=page.locator('label').filter({hasText:'Duración'}).locator('input');
  await expect(duration).toHaveValue('6');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await expect(duration).toHaveValue('8');
});

test('ripple cierra el hueco en la misma pista y permite deshacer',async ({page})=>{
  await openEditor(page);
  await page.getByRole('button',{name:'Añadir Costa dorada.jpg',exact:true}).click();
  const clips=page.locator('.timeline-clip.image');await expect(clips).toHaveCount(2);
  await page.getByRole('button',{name:'Ripple',exact:true}).click();
  await clips.first().click();await page.getByRole('button',{name:'Eliminar clip'}).click();
  await expect(clips).toHaveCount(1);await expect(clips.first()).toHaveCSS('left','0px');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(clips).toHaveCount(2);
});

test('anima opacidad, interpola en preview y recupera claves tras recargar',async ({page})=>{
  await openEditor(page);await removeExampleTitle(page);
  await page.getByRole('button',{name:'＋ Añadir clave'}).click();
  const opacity=page.getByLabel('Opacidad',{exact:true});await opacity.focus();await opacity.press('Home');
  await page.locator('.ruler').click({position:{x:280,y:10}});
  await page.getByRole('button',{name:'＋ Añadir clave'}).click();await opacity.focus();await opacity.press('End');
  await page.locator('.ruler').click({position:{x:140,y:10}});
  await expect(page.locator('.preview-media')).toHaveCSS('opacity','0.5');
  await expect(page.locator('.keyframe-marker')).toHaveCount(2);
  await expect(page.locator('.saved')).toContainText('Guardado');
  await page.reload();await expect(page.locator('.keyframe-marker')).toHaveCount(2);
});

test('exporta video local WebM sin marca de agua',async ({page})=>{
  test.setTimeout(90_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await openEditor(page);await removeExampleTitle(page);
  await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  const supports=await page.evaluate(async()=>{
    if(typeof VideoEncoder==='undefined')return false;
    if(typeof AudioEncoder!=='undefined')try{await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});}catch{/* el vídeo silencioso no requiere Opus */}
    for(const codec of ['vp09.00.10.08','vp8'])try { if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3_000_000})).supported)return true; } catch { /* try next */ }
    return false;
  });
  test.skip(!supports,'El navegador de pruebas no ofrece VP8/VP9 para esta resolución.');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  expect(file.suggestedFilename()).toMatch(/\.webm$/);
  const stream=await file.createReadStream();let bytes=0;for await(const chunk of stream)bytes+=chunk.length;
  expect(bytes).toBeGreaterThan(1000);
});

test('estilos de color se previsualizan, deshacen y persisten',async ({page})=>{
  await openEditor(page);await removeExampleTitle(page);
  await page.getByRole('button',{name:'Efectos',exact:true}).click();
  await page.getByRole('button',{name:'Aplicar estilo Monocromo'}).click();
  const image=page.locator('.preview-media');
  await expect(image).toHaveCSS('filter',/grayscale\(1\)/);
  await expect(page.getByRole('slider',{name:'Blanco y negro'})).toHaveValue('100');
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await expect(image).toHaveCSS('filter',/grayscale\(0\)/);
  await page.getByRole('button',{name:'Rehacer',exact:true}).click();
  await expect(image).toHaveCSS('filter',/grayscale\(1\)/);
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await expect(image).toHaveCSS('filter',/grayscale\(1\)/);
  await page.locator('.timeline-clip.image').click();await page.getByRole('button',{name:'Color',exact:true}).click();
  await page.getByRole('button',{name:'Restablecer',exact:true}).click();await expect(image).toHaveCSS('filter',/grayscale\(0\)/);
});

test('exporta el filtro monocromo en los píxeles del WebM',async ({page})=>{
  test.setTimeout(90_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await openEditor(page);await removeExampleTitle(page);
  await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  const supports=await page.evaluate(async()=>{
    if(typeof VideoEncoder==='undefined')return false;
    if(typeof AudioEncoder!=='undefined')try{await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});}catch{/* el vídeo silencioso no requiere Opus */}
    for(const codec of ['vp09.00.10.08','vp8'])try { if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3_000_000})).supported)return true; } catch { /* try next */ }
    return false;
  });
  test.skip(!supports,'El navegador de pruebas no ofrece VP8/VP9 para esta resolución.');
  await page.getByRole('button',{name:'Efectos',exact:true}).click();await page.getByRole('button',{name:'Aplicar estilo Monocromo'}).click();
  const supportsFilter=await page.evaluate(()=>{const ctx=document.createElement('canvas').getContext('2d');return !!ctx && 'filter' in ctx;});
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  if(!supportsFilter){await page.getByRole('button',{name:'Exportar WebM'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('no permite exportar los ajustes de color');return;}
  const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const stream=await file.createReadStream();const chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));
  const encoded=Buffer.concat(chunks).toString('base64');
  const difference=await page.evaluate(async (base64)=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));
    try {const v=document.createElement('video');v.src=url;v.muted=true;await new Promise<void>((resolve,reject)=>{v.onloadeddata=()=>resolve();v.onerror=()=>reject(new Error('WebM no decodificable'));});
      await new Promise<void>((resolve,reject)=>{v.onseeked=()=>resolve();v.onerror=()=>reject(new Error('No se pudo buscar en el WebM'));v.currentTime=.5;});
      const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90;const ctx=canvas.getContext('2d')!;ctx.drawImage(v,0,0,160,90);const data=ctx.getImageData(0,0,160,90).data;let total=0,brightness=0;for(let i=0;i<data.length;i+=4){total+=Math.abs(data[i]-data[i+1])+Math.abs(data[i+1]-data[i+2]);brightness+=data[i]+data[i+1]+data[i+2];}return {difference:total/(data.length/4),brightness:brightness/(data.length/4)/3};
    }finally{URL.revokeObjectURL(url);}
  },encoded);
  expect(difference.difference).toBeLessThan(5);
  expect(difference.brightness).toBeGreaterThan(10);
});

test('duplica un clip al final de su pista y permite deshacer y rehacer',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('.timeline-clip.image').click();
  await page.getByRole('button',{name:'Duplicar clip al final de la pista'}).click();
  await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
  await expect(page.locator('.timeline-clip.image.is-selected')).toHaveCount(1);
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(1);
  await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
});
