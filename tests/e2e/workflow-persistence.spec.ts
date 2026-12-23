import {expect,test} from '@playwright/test';
import {resolve} from 'node:path';

test('proyecto nuevo: video, audio y texto en línea de tiempo, visor y reapertura',async({page})=>{
 test.setTimeout(90000);
 await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');
 await page.getByRole('button',{name:'Mover biblioteca al otro lado'}).click();await page.getByRole('button',{name:'Mover línea de tiempo arriba'}).click();await page.getByRole('separator',{name:'Ajustar ancho de biblioteca'}).focus();await page.keyboard.press('ArrowLeft');
 const media=page.locator('input[accept^="video/*,audio/*,image/*"][multiple]');
 await media.setInputFiles([resolve('tests/fixtures/sync-flash.webm'),resolve('tests/fixtures/pausas.wav')]);
 await expect(page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Audio',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir pausas.wav',exact:true})).toBeVisible({timeout:30000});
 await page.getByRole('button',{name:'Medios',exact:true}).first().click();await page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true}).click();
 await page.getByRole('button',{name:'Audio',exact:true}).first().click();await page.getByRole('button',{name:'Añadir pausas.wav',exact:true}).click();
 await page.getByRole('button',{name:'Texto',exact:true}).first().click();await page.getByRole('button',{name:'Añadir texto',exact:false}).click();await page.getByLabel('Contenido del texto').fill('Mi historia');
 async function verify(){await expect(page.locator('.timeline-clip.video')).toContainText('sync-flash.webm');await expect(page.locator('.timeline-clip.audio')).toContainText('pausas.wav');await expect(page.locator('.timeline-clip.text')).toBeVisible();await expect(page.locator('.preview-screen video')).toBeVisible();await expect(page.locator('.preview-screen audio')).toHaveCount(1);await expect(page.locator('.preview-text')).toContainText('Mi historia');await expect.poll(()=>page.locator('.preview-screen video').evaluate((el:HTMLVideoElement)=>el.readyState),{timeout:15000}).toBeGreaterThanOrEqual(2);await expect.poll(()=>page.locator('.preview-screen audio').evaluate((el:HTMLAudioElement)=>el.readyState),{timeout:15000}).toBeGreaterThanOrEqual(2);}
 await verify();
 // Registrar los avances durante la reproducción evita esperar una vez que
 // el clip ha terminado y su elemento deja de estar activo.
 // La captura en el documento también observa elementos que se vuelvan a montar.
 await page.evaluate(()=>{const state={video:0,audio:0};(window as unknown as {playbackSeen:typeof state}).playbackSeen=state;document.addEventListener('timeupdate',event=>{const media=event.target;if(!(media instanceof HTMLMediaElement)||!media.closest('.preview-screen'))return;const kind=media instanceof HTMLVideoElement?'video':media instanceof HTMLAudioElement?'audio':null;if(kind)state[kind]=Math.max(state[kind],media.currentTime);},true);});
 await page.getByRole('button',{name:'Reproducir',exact:true}).click();
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {playbackSeen:{video:number}}).playbackSeen.video),{timeout:10000}).toBeGreaterThan(.15);
 await expect.poll(()=>page.evaluate(()=>(window as unknown as {playbackSeen:{audio:number}}).playbackSeen.audio),{timeout:10000}).toBeGreaterThan(.1);
 const pause=page.getByRole('button',{name:'Pausar',exact:true});if(await pause.isVisible())await pause.click();await page.getByRole('button',{name:'Ir al inicio'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await verify();
 await page.getByRole('button',{name:'Volver a proyectos'}).click();await page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');await verify();
});

test('importa directamente a la línea de tiempo y conserva medios tras recargar',async({page})=>{
 test.setTimeout(90000);await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);
 await picker.setFiles([resolve('tests/fixtures/sync-flash.webm'),resolve('tests/fixtures/tono.wav')]);
 await expect(page.locator('.timeline-clip.video')).toContainText('sync-flash.webm',{timeout:30000});await expect(page.locator('.timeline-clip.audio')).toContainText('tono.wav',{timeout:30000});
 await expect(page.locator('.preview-screen video')).toBeVisible();await expect(page.locator('.preview-screen audio')).toHaveCount(1);await expect(page.locator('.saved')).toContainText('Guardado');
 await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.timeline-clip.video')).toBeVisible();await expect(page.locator('.timeline-clip.audio')).toBeVisible();await expect(page.locator('.preview-screen video')).toBeVisible();await expect(page.locator('.preview-screen audio')).toHaveCount(1);
});

test('soltar archivo en línea de tiempo lo añade, sin fingir que se añadió si está bloqueada',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Bloquear Video 1'}).click();
 const data=await page.evaluateHandle(()=>{const transfer=new DataTransfer();const canvas=document.createElement('canvas');canvas.width=8;canvas.height=8;const raw=atob(canvas.toDataURL('image/png').split(',')[1]);transfer.items.add(new File([Uint8Array.from(raw,c=>c.charCodeAt(0))],'soltado.png',{type:'image/png'}));return transfer;});
 await page.locator('.timeline').dispatchEvent('drop',{dataTransfer:data});await expect(page.locator('.toast')).toContainText('quedó solo en la biblioteca');await expect(page.locator('.timeline-clip.image')).toHaveCount(1);await expect(page.getByRole('button',{name:'Añadir soltado.png',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Desbloquear Video 1'}).click();await page.locator('.timeline').dispatchEvent('drop',{dataTransfer:data});await expect(page.locator('.timeline-clip.image')).toHaveCount(2);await expect(page.locator('.timeline-clip.image').last()).toContainText('soltado.png');await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
});

test('admite MIME genérico para archivos conocidos y mantiene el medio al reabrir',async({page})=>{
 const {readFile}=await import('node:fs/promises');await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await picker.setFiles({name:'sin-mime.webm',mimeType:'application/octet-stream',buffer:await readFile(resolve('tests/fixtures/sync-flash.webm'))});
 await expect(page.locator('.timeline-clip.video')).toContainText('sin-mime.webm',{timeout:30000});await expect(page.locator('.preview-screen video')).toBeVisible();await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.timeline-clip.video')).toContainText('sin-mime.webm');await expect(page.locator('.preview-screen video')).toBeVisible();
});

test('el visor vuelve a buscar el recorte cuando llegan metadatos tardíos',async({page})=>{
 await page.addInitScript(()=>{const d=Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype,'currentTime')!;Object.defineProperty(HTMLMediaElement.prototype,'currentTime',{configurable:true,get:d.get,set(value){if(this.classList.contains('preview-media')&&this.readyState===0){(window as unknown as {failedSeek:number}).failedSeek=((window as unknown as {failedSeek:number}).failedSeek||0)+1;throw new DOMException('Metadatos pendientes','InvalidStateError');}d.set!.call(this,value);}});});
 await page.goto('/');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await picker.setFiles(resolve('tests/fixtures/sync-flash.webm'));await expect(page.locator('.timeline-clip.video')).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);const {readFile}=await import('node:fs/promises');const p=JSON.parse(await readFile((await file.path())!,'utf8'));p.clips[0]={...p.clips[0],id:crypto.randomUUID(),offset:.5,duration:1};
 await page.locator('input[accept^=".json"]').setInputFiles({name:'recorte.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await expect(page.getByText('Proyecto abierto',{exact:false})).toBeVisible();await expect.poll(()=>page.evaluate(()=>(window as unknown as {failedSeek:number}).failedSeek||0)).toBeGreaterThan(0);await expect.poll(()=>page.locator('.preview-screen video').evaluate((v:HTMLVideoElement)=>v.currentTime),{timeout:15000}).toBeCloseTo(.5,1);
});

test('espera la liberación breve del bloqueo antes de entrar en solo lectura',async({page,context})=>{
 await page.goto('/');test.skip(!(await page.evaluate(()=>!!navigator.locks)),'Este navegador no expone Web Locks.');
 const holder=await context.newPage();await holder.goto('/');await holder.evaluate(()=>{void navigator.locks.request('rewind-editor-writer',async()=>{(window as unknown as {lockHeld:boolean}).lockHeld=true;await new Promise(resolve=>setTimeout(resolve,1200));});});await expect.poll(()=>holder.evaluate(()=>(window as unknown as {lockHeld?:boolean}).lockHeld)).toBe(true);
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado',{timeout:10000});await expect(page.getByRole('dialog',{name:'Protección del proyecto'})).toHaveCount(0);await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill('Editable tras espera');await expect(page.locator('.saved')).toContainText('Guardado');await holder.close();
});
