import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

// Muestras sintéticas 660 Hz. Se inspeccionan las muestras PCM exportadas, no solo la extensión.
for(const format of [
 {file:'tono.wav',mime:'audio/wav'},
 {file:'tono-44100.mp3',mime:'audio/mpeg'},
 {file:'audio-660.flac',mime:'audio/flac'},
 {file:'audio-660.aac',mime:'audio/aac'},
 {file:'audio-660.ogg',mime:'audio/ogg; codecs="vorbis"'},
 {file:'audio-660.opus',mime:'audio/ogg; codecs="opus"'},
 {file:'audio-660.m4a',mime:'audio/mp4; codecs="mp4a.40.2"'},
 {file:'audio-660.weba',mime:'audio/webm; codecs="opus"'},
 {file:'audio-660.webm',mime:'audio/webm; codecs="opus"'},
 {file:'audio-660.mp4',mime:'audio/mp4; codecs="mp4a.40.2"'},
]) test(`audio ${format.file}: verificar importación, reproducción y exportación`,async({page,browserName})=>{
 test.setTimeout(90000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 const supported=await page.evaluate(mime=>!!document.createElement('audio').canPlayType(mime),format.mime);test.skip(!supported,'El navegador no anuncia reproducción para este códec.');
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 // MIME genérico: simula un sistema que no reconoce estas extensiones.
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);
 await picker.setFiles({name:format.file,mimeType:'application/octet-stream',buffer:await readFile(resolve('tests/fixtures',format.file))});
 const clip=page.locator('.timeline-clip.audio').filter({hasText:format.file});
 // El WebKit automatizado anuncia AAC ADTS pero no consigue abrir esta muestra.
 if(browserName==='webkit' && format.file.endsWith('.aac')) {await expect(page.locator('.toast')).toContainText(/El navegador no puede abrir|tardó demasiado|No se pudo determinar la duración/,{timeout:22000});await expect(clip).toHaveCount(0);return;}
 try{await expect(clip).toBeVisible({timeout:30000});}catch(error){console.log('AUDIO_IMPORT_DIAGNOSTIC '+JSON.stringify({browserName,file:format.file,toast:await page.locator('.toast[role=status]').allTextContents(),clips:await page.locator('.timeline-clip.audio').count(),library:await page.getByRole('button',{name:`Añadir ${format.file}`,exact:true}).count()}));throw error;}await expect(page.locator('.preview-screen audio')).toHaveCount(1);
 await page.getByRole('button',{name:'Reproducir',exact:true}).click();await expect.poll(()=>page.locator('.preview-screen audio').evaluate((e:HTMLAudioElement)=>e.currentTime),{timeout:10000}).toBeGreaterThan(.1);await page.getByRole('button',{name:'Pausar',exact:true}).click();await page.getByRole('button',{name:'Ir al inicio'}).click();
 await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await expect(clip).toBeVisible();await expect(page.locator('.preview-screen audio')).toHaveCount(1);
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('wav');await page.getByLabel('Exportar solo un intervalo').check();await page.getByLabel('Inicio de exportación').fill('0');await page.getByLabel('Fin de exportación').fill('1');
 // WebKit de CI reproduce FLAC, pero carece del decodificador de exportación.
 if(browserName==='webkit' && format.file.endsWith('.flac')){await page.getByRole('button',{name:'Exportar WAV'}).click();await expect(page.locator('.modal-notice')).toContainText(/No se puede decodificar el audio|no pudo decodificar un medio|tardó demasiado/,{timeout:25000});await expect(clip).toHaveCount(1);return;}
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),page.getByRole('button',{name:'Exportar WAV'}).click()]);const bytes=await readFile((await download.path())!);expect(bytes.toString('ascii',0,4)).toBe('RIFF');const rate=bytes.readUInt32LE(24),channels=bytes.readUInt16LE(22);expect(rate).toBe(48000);let sin=0,cos=0;const from=Math.floor(rate*.2),to=Math.floor(rate*.8);for(let i=from;i<to;i++){const v=bytes.readInt16LE(44+i*channels*2)/32768,phase=2*Math.PI*660*i/rate;sin+=v*Math.sin(phase);cos+=v*Math.cos(phase);}expect(2*Math.hypot(sin,cos)/(to-from)).toBeGreaterThan(.04);
});

test('rechaza un audio dañado sin añadir clips ni reemplazar el proyecto',async({page})=>{
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const before=await page.locator('.timeline-clip').count();
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await picker.setFiles({name:'dañado.flac',mimeType:'application/octet-stream',buffer:Buffer.from('no es audio')});await expect(page.locator('.toast')).toContainText('El navegador no puede abrir dañado.flac');expect(await page.locator('.timeline-clip').count()).toBe(before);await expect(page.locator('.timeline-clip.audio')).toHaveCount(0);
});

for(const name of ['audio-660.flac','audio-660.ogg','audio-660.mp4']) test(`el tono de ${name} se escucha también en WebM`,async({page,browserName})=>{
 test.skip(browserName!=='chromium','Comprobación de muestras WebM en Chromium.');test.setTimeout(90000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await picker.setFiles({name,mimeType:name.endsWith('.ogg')?'application/ogg':'application/octet-stream',buffer:await readFile(resolve('tests/fixtures',name))});await expect(page.locator('.timeline-clip.audio').filter({hasText:name})).toBeVisible();
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Exportar solo un intervalo').check();await page.getByLabel('Inicio de exportación').fill('0');await page.getByLabel('Fin de exportación').fill('1');const [download]=await Promise.all([page.waitForEvent('download',{timeout:60000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const bytes=await readFile((await download.path())!);
 const amplitude=await page.evaluate(async base64=>{const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));const context=new AudioContext();try{const buffer=await context.decodeAudioData(bytes.buffer);const samples=buffer.getChannelData(0),rate=buffer.sampleRate;let sin=0,cos=0;const from=Math.floor(rate*.2),to=Math.floor(rate*.8);for(let i=from;i<to;i++){sin+=samples[i]*Math.sin(2*Math.PI*660*i/rate);cos+=samples[i]*Math.cos(2*Math.PI*660*i/rate);}return 2*Math.hypot(sin,cos)/(to-from);}finally{await context.close();}},bytes.toString('base64'));expect(amplitude).toBeGreaterThan(.04);
});

test('vincula audio con MIME genérico y lo conserva tras recargar',async({page})=>{
 test.skip(!(await page.evaluate(()=>!!document.createElement('audio').canPlayType('audio/wav'))),'El navegador no anuncia WAV.');
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);const project=JSON.parse(await readFile((await download.path())!,'utf8'));
 project.assets.push({id:'missing-audio',kind:'audio',name:'faltante.wave',duration:1,mime:'audio/wav',size:1});project.clips.push({id:'audio-clip',assetId:'missing-audio',kind:'audio',trackId:'audio-1',start:0,duration:.5,offset:0,name:'faltante.wave',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1});await page.locator('input[accept^=".json"]').setInputFiles({name:'missing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});await expect(page.getByRole('status')).toContainText('Proyecto abierto');await page.getByRole('button',{name:'Audio',exact:true}).first().click();
 const [picker]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await picker.setFiles({name:'audio.wave',mimeType:'application/octet-stream',buffer:await readFile(resolve('tests/fixtures/tono.wav'))});await expect(page.getByRole('status')).toContainText('Archivo vinculado');await expect(page.locator('.preview-screen audio')).toHaveCount(1);await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.preview-screen audio')).toHaveCount(1);
});
