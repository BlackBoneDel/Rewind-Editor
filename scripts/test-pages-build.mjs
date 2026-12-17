// Verifica la compilación real con base de subdirectorio, sin depender de Vite dev.
import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {ALL_FORMATS,BlobSource,Input} from 'mediabunny';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

const base=process.env.REWIND_PAGES_BASE??'/Rewind-Editor/';
if(!/^\/[A-Za-z0-9_.-]+\/$/.test(base))throw Error('Ruta de prueba inválida');
const server=await preview({configFile:false,base,build:{outDir:resolve(process.env.REWIND_PAGES_DIST??'dist')},preview:{host:'0.0.0.0',port:0}});
let browser;
try {
 const addr=server.httpServer.address();if(!addr||typeof addr==='string')throw Error('No se pudo iniciar la vista de prueba');
 const origin=`http://127.0.0.1:${addr.port}`,errors=[],external=[];
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
 const context=await browser.newContext({acceptDownloads:true});
 await context.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 context.on('request',r=>{const url=new URL(r.url());if(['http:','https:'].includes(url.protocol)&&url.origin!==origin)external.push(url.origin);});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 const response=await page.goto(origin+base);if(!response?.ok())throw Error(`Inicio HTTP ${response?.status()}`);
 await page.locator('.home-offline').getByText('Aplicación preparada para abrir sin conexión').waitFor({timeout:45000});
 await page.getByRole('button',{name:'Probar con el video incluido'}).click();
 await page.locator('.timeline-clip.video').waitFor();await page.locator('.saved').getByText('Guardado localmente').waitFor();
 if(!new URL(page.url()).pathname.startsWith(base))throw Error('El proyecto salió de la ruta de publicación');
 await page.locator('.timeline-clip.video').click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Resolución').selectOption('720');
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
 const path=await download.path();if(!path)throw Error('No se generó una descarga');const bytes=await readFile(path);
 const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});
 try{const video=await input.getPrimaryVideoTrack();if(!video||await video.getCodedWidth()!==1280||await video.getCodedHeight()!==720||await input.computeDuration()>1.2||bytes.length<1000)throw Error('Salida de video inválida');}finally{input.dispose();}
 await page.locator('.saved').getByText('Guardado localmente').waitFor();await page.getByRole('button',{name:'Volver a proyectos'}).click();
 await page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'}).waitFor();await context.setOffline(true);await page.reload();
 await page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'}).click();await page.locator('.timeline-clip.video').waitFor();
 await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));await page.getByRole('button',{name:'Audio',exact:true}).first().click();await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).click();await page.getByText('Audio preparado en memoria: tono.wav').waitFor({timeout:30000});await page.getByRole('img',{name:'Forma de onda de tono.wav'}).waitFor({timeout:30000});await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono-44100.mp3'));await page.getByRole('button',{name:'Añadir tono-44100.mp3',exact:true}).click();await page.getByRole('button',{name:'Analizar forma de onda de tono-44100.mp3'}).click();await page.getByRole('img',{name:'Forma de onda de tono-44100.mp3'}).waitFor({timeout:30000});
 await page.getByRole('button',{name:'Exportar',exact:true}).click();const [audioDownload]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const audioBytes=await readFile((await audioDownload.path()));const audioInput=new Input({source:new BlobSource(new Blob([audioBytes])),formats:ALL_FORMATS});try{if(!await audioInput.getPrimaryAudioTrack())throw Error('Exportación offline sin audio');}finally{audioInput.dispose();}
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('wav');await page.getByLabel('Exportar solo un intervalo').check();await page.getByLabel('Inicio de exportación').fill('0');await page.getByLabel('Fin de exportación').fill('1');const [wavDownload]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WAV'}).click()]);const wavBytes=await readFile((await wavDownload.path()));if(wavBytes.toString('ascii',0,4)!=='RIFF'||wavBytes.readUInt32LE(24)!==48000||wavBytes.length!==192044)throw Error('Exportación WAV offline inválida');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('png');const [pngDownload]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar PNG'}).click()]);const pngBytes=await readFile((await pngDownload.path()));if(pngBytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||pngBytes.length<100)throw Error('Captura PNG offline inválida');
 await page.getByRole('button',{name:'Texto',exact:true}).click();const srt='1\n00:00:00,000 --> 00:00:01,000\nSubtítulo offline\n';await page.locator('input[accept*=".srt"]').setInputFiles({name:'offline.srt',mimeType:'application/x-subrip',buffer:Buffer.from(srt)});await page.getByText('Se importaron 1 subtítulos en una pista nueva.').waitFor();const [srtDownload]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar SRT'}).click()]);if(await readFile(await srtDownload.path(),'utf8')!==srt)throw Error('SRT offline inválido');
 await page.getByRole('button',{name:'Medios',exact:true}).first().click();const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await chooser.setFiles(resolve('tests/fixtures/sync-flash.webm'));await page.locator('.timeline-clip.video').filter({hasText:'sync-flash.webm'}).waitFor({timeout:30000});await page.locator('.saved').getByText('Guardado localmente').waitFor({timeout:30000});await page.reload();await page.locator('.timeline-clip.video').filter({hasText:'sync-flash.webm'}).waitFor({timeout:30000});await page.locator('.timeline-clip.audio').first().waitFor();await page.locator('.timeline-clip.text').first().waitFor();
 if(errors.length||external.length)throw Error(JSON.stringify({errors,external}));
 console.log('OK: subruta, preparación offline, ejemplo, exportación 720p, reapertura, formas de onda WAV/MP3 y exportación de audio WAV captura PNG, SRT, importación directa y persistencia offline.');await context.close();
}finally{await browser?.close();await new Promise((resolveClose,reject)=>server.httpServer.close(err=>err?reject(err):resolveClose()));}
