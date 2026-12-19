import {expect,test} from '@playwright/test';
import {resolve} from 'node:path';

const open=async(page:import('@playwright/test').Page)=>{await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');};
test('ajustar restablece el zoom del visor sin cambiar el proyecto',async({page})=>{
 await open(page);const screen=page.locator('.preview-screen'),initial=(await screen.boundingBox())!.width;
 await page.getByLabel('Zoom del visor').fill('200');await expect(page.locator('.viewer')).toHaveClass(/viewer-expanded/);await expect.poll(async()=>(await screen.boundingBox())!.width).toBeGreaterThan(initial);const viewport=(await page.locator('.preview-viewport').boundingBox())!,frame=(await screen.boundingBox())!;expect(frame.width).toBeLessThanOrEqual(viewport.width+1);expect(frame.height).toBeLessThanOrEqual(viewport.height+1);
 await page.getByRole('button',{name:'⊞ Ajustar',exact:true}).click();await expect(page.getByLabel('Zoom del visor')).toHaveValue('100');await expect.poll(async()=>(await screen.boundingBox())!.width).toBeCloseTo(initial,0);
});
test('editar texto en el visor cambia el inspector, permite deshacer y persiste',async({page})=>{
 await open(page);await page.getByRole('button',{name:'Audio',exact:true}).last().click();
 await page.getByRole('button',{name:'Editar texto A donde nos lleve el viento'}).click();const editor=page.getByLabel('Editar texto en el visor');await expect(editor).toBeFocused();await editor.fill('Hola mundo');await editor.blur();
 await expect(page.getByLabel('Contenido del texto')).toHaveValue('Hola mundo');await expect(page.locator('.preview-text')).toHaveText('Hola mundo');
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.locator('.preview-text')).toHaveText('A donde nos lleve el viento');
 await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.preview-text')).toHaveText('Hola mundo');await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.preview-text')).toHaveText('Hola mundo');
});
test('arrastra el texto en el visor, guarda la posición y permite deshacer',async({page})=>{
 await open(page);const text=page.getByRole('button',{name:'Editar texto A donde nos lleve el viento'}),box=(await text.boundingBox())!;
 await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+40,box.y+box.height/2+20,{steps:5});await page.mouse.up();
 const x=Number(await page.getByLabel('Posición X').inputValue()),y=Number(await page.getByLabel('Posición Y').inputValue());expect(x).toBeGreaterThan(50);expect(y).toBeGreaterThan(20);await expect(page.getByLabel('Editar texto en el visor')).toHaveCount(0);
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByLabel('Posición X')).toHaveValue('0');await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('.timeline-clip.text').click();expect(Number(await page.getByLabel('Posición X').inputValue())).toBeCloseTo(x,1);
});
test('clic derecho crea texto en la posición elegida del visor',async({page})=>{
 await open(page);const screen=page.locator('.preview-screen'),box=(await screen.boundingBox())!;await screen.click({button:'right',position:{x:box.width*.75,y:box.height*.25}});
 await page.getByRole('button',{name:'Añadir texto aquí'}).click();await expect(page.locator('.timeline-clip.text')).toHaveCount(2);
 expect(Number(await page.getByLabel('Posición X').inputValue())).toBeGreaterThan(470);expect(Number(await page.getByLabel('Posición Y').inputValue())).toBeLessThan(-260);
});
test('el orden por pistas afecta al visor y se guarda con deshacer',async({page})=>{
 await open(page);await page.locator('.timeline-clip.text').click();const screen=page.locator('.preview-screen');
 await expect(screen.locator(':scope > .preview-text')).toHaveCount(1);expect(await screen.locator(':scope > .preview-media, :scope > .preview-text').evaluateAll(items=>items.map(e=>e.className))).toEqual(['preview-media preview-image','preview-text preview-text-button']);
 await page.getByRole('button',{name:'Al fondo'}).click();expect(await screen.locator(':scope > .preview-media, :scope > .preview-text').evaluateAll(items=>items.map(e=>e.className))).toEqual(['preview-text preview-text-button','preview-media preview-image']);
 await page.getByRole('button',{name:'Deshacer',exact:true}).click();expect(await screen.locator(':scope > .preview-media, :scope > .preview-text').evaluateAll(items=>items.map(e=>e.className))).toEqual(['preview-media preview-image','preview-text preview-text-button']);
 await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await expect(screen.locator('.preview-media')).toBeVisible();expect(await screen.locator(':scope > .preview-media, :scope > .preview-text').evaluateAll(items=>items.map(e=>e.className))).toEqual(['preview-text preview-text-button','preview-media preview-image']);
});
test('el orden de capas también cambia los fotogramas exportados',async({page,browserName})=>{
 test.skip(browserName!=='chromium','La comparación de píxeles se ejecuta en Chromium.');test.setTimeout(120_000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await open(page);
 await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('1');await page.locator('.timeline-clip.text').click();
 await page.getByLabel('Contenido del texto').fill('XXXXXXXXXXXX');await page.getByLabel('Tamaño').fill('300');await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('1');
 async function output(){await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const stream=await file.createReadStream(),parts:Buffer[]=[];for await(const part of stream)parts.push(Buffer.from(part));return Buffer.concat(parts).toString('base64');}
 const front=await output();await page.getByRole('button',{name:'Al fondo'}).click();const back=await output();
 const difference=await page.evaluate(async encoded=>{
  async function pixels(value:string){const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('no se pudo leer'));});await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('no se pudo buscar'));v.currentTime=.5;});const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;const ctx=canvas.getContext('2d')!;ctx.drawImage(v,0,0,320,180);return ctx.getImageData(0,0,320,180).data;}finally{URL.revokeObjectURL(url);}}
  const a=await pixels(encoded[0]),b=await pixels(encoded[1]);let sum=0;for(let i=0;i<a.length;i+=4)sum+=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2]);return sum/(320*180*3);
 },[front,back]);expect(difference).toBeGreaterThan(2);
});
test('el texto de dos líneas aparece en dos bandas en el vídeo exportado',async({page,browserName})=>{
 test.skip(browserName!=='chromium','La comparación de píxeles se ejecuta en Chromium.');test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await open(page);
 await page.locator('.timeline-clip.image').click();await page.getByRole('button',{name:'Eliminar clip'}).click();await page.locator('.timeline-clip.text').click();await page.getByLabel('Contenido del texto').fill('XXXXXXXX\nXXXXXXXX');await page.getByLabel('Tamaño').fill('300');await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('1');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const stream=await file.createReadStream(),parts:Buffer[]=[];for await(const part of stream)parts.push(Buffer.from(part));
 const bands=await page.evaluate(async value=>{const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise<void>((yes,no)=>{v.onloadeddata=()=>yes();v.onerror=()=>no(Error('no se pudo leer'));});await new Promise<void>((yes,no)=>{v.onseeked=()=>yes();v.onerror=()=>no(Error('no se pudo buscar'));v.currentTime=.5;});const c=document.createElement('canvas');c.width=320;c.height=180;const ctx=c.getContext('2d')!;ctx.drawImage(v,0,0,320,180);const pixels=ctx.getImageData(0,0,320,180).data;return [[35,85],[95,145]].map(([lo,hi])=>{let bright=0;for(let y=lo;y<hi;y++)for(let x=0;x<320;x++){const i=(y*320+x)*4;if(pixels[i]>180&&pixels[i+1]>180&&pixels[i+2]>180)bright++;}return bright;});}finally{URL.revokeObjectURL(url);}},Buffer.concat(parts).toString('base64'));
 expect(bands[0]).toBeGreaterThan(100);expect(bands[1]).toBeGreaterThan(100);
});
test('antes de un clip desplazado el visor muestra fondo negro',async({page})=>{
 await open(page);await page.locator('.timeline-clip.text').click();await page.getByRole('button',{name:'Eliminar clip'}).click();await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Inicio'}).locator('input').fill('2');
 await expect(page.locator('.preview-screen')).toHaveCSS('background-color','rgb(0, 0, 0)');await expect(page.locator('.preview-media')).toHaveCount(0);await page.locator('.ruler').click({position:{x:210,y:10}});await expect(page.locator('.preview-media')).toBeVisible();
});
test('arrastrar la regla navega y los controles permiten alejar y estirar la línea',async({page})=>{
 await open(page);const ruler=page.locator('.ruler'),box=(await ruler.boundingBox())!;await page.mouse.move(box.x+70,box.y+10);await page.mouse.down();await page.mouse.move(box.x+210,box.y+10,{steps:4});await page.mouse.up();await expect(page.locator('.timecode')).toHaveText('00:00:03:00');
 const before=(await page.locator('.timeline').boundingBox())!.height;await page.getByLabel('Altura de la línea de tiempo').fill('400');await expect.poll(async()=>(await page.locator('.timeline').boundingBox())!.height).toBeGreaterThan(before);
 await page.getByLabel('Zoom de la línea de tiempo').fill('0');await expect(page.locator('.timeline-canvas')).toHaveCSS('width','920px');await page.getByLabel('Zoom de la línea de tiempo').fill('100');await expect(page.locator('.ruler-mark').nth(1)).toContainText('.');
});
test('la duración del fundido es personalizable y se conserva al recargar',async({page})=>{
 await open(page);await page.locator('.timeline-clip.image').click();await page.getByLabel('Fundido').fill('2');await page.getByRole('button',{name:'Fundido de entrada y salida'}).click();
 await page.locator('.ruler').click({position:{x:70,y:10}});await expect(page.locator('.preview-media')).toHaveCSS('opacity','0.5');await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await page.locator('.ruler').click({position:{x:70,y:10}});await expect(page.locator('.preview-media')).toHaveCSS('opacity','0.5');
});
test('el volumen también reduce el audio exportado',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Medición de audio exportado realizada en Chromium.');test.setTimeout(120_000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await open(page);
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));
 await page.getByRole('button',{name:'Audio',exact:true}).first().click();await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).click();await page.locator('.timeline-clip.audio').click();await page.getByRole('button',{name:'Audio',exact:true}).last().click();
 async function output(){await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const stream=await file.createReadStream(),parts:Buffer[]=[];for await(const part of stream)parts.push(Buffer.from(part));return Buffer.concat(parts).toString('base64');}
 const full=await output();await page.getByRole('slider',{name:'Volumen',exact:true}).fill('25');const quiet=await output();
 const levels=await page.evaluate(async values=>{const context=new AudioContext();try{const result=[];for(const value of values){const bytes=Uint8Array.from(atob(value),c=>c.charCodeAt(0)),decoded=await context.decodeAudioData(bytes.buffer.slice(0)),samples=decoded.getChannelData(0);let power=0,count=0;for(let i=Math.floor(decoded.sampleRate*.2);i<Math.min(samples.length,Math.floor(decoded.sampleRate*.8));i++){power+=samples[i]*samples[i];count++;}result.push(Math.sqrt(power/count));}return result;}finally{await context.close();}},[full,quiet]);
 expect(levels[0]).toBeGreaterThan(.02);expect(levels[1]/levels[0]).toBeGreaterThan(.15);expect(levels[1]/levels[0]).toBeLessThan(.35);
});
test('el volumen del audio cambia en el elemento de reproducción',async({page})=>{
 await open(page);await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));await expect(page.getByRole('status')).toContainText('listo para usar');await page.getByRole('button',{name:'Audio',exact:true}).first().click();await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).click();await page.locator('.timeline-clip.audio').click();await page.getByRole('button',{name:'Audio',exact:true}).last().click();
 await page.getByRole('slider',{name:'Volumen',exact:true}).fill('25');await expect(page.locator('.preview-screen audio')).toHaveJSProperty('volume',.25);await page.getByRole('slider',{name:'Volumen',exact:true}).fill('0');await expect(page.locator('.preview-screen audio')).toHaveJSProperty('volume',0);
});
