// Prueba opcional con modelo y WAV locales, nunca descargados por este script.
import {preview} from 'vite';
import {chromium} from '@playwright/test';
import {resolve} from 'node:path';
const model=process.env.REWIND_TEST_VOICE_MODEL,audio=process.env.REWIND_TEST_VOICE_WAV;
if(!model||!audio)throw Error('Indica REWIND_TEST_VOICE_MODEL y REWIND_TEST_VOICE_WAV.');
const base='/Rewind-Editor/',server=await preview({configFile:false,base,build:{outDir:resolve('dist')},preview:{host:'0.0.0.0',port:0}});let browser;
try{
 const origin=`http://127.0.0.1:${server.httpServer.address().port}`,external=[],errors=[];
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}: {})});
 const context=await browser.newContext(),page=await context.newPage();page.setDefaultTimeout(30000);page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{const url=new URL(r.url());if(['http:','https:'].includes(url.protocol)&&url.origin!==origin)external.push(url.origin);});
 await page.goto(origin+base);await page.locator('.home-offline').getByText('Aplicación preparada para abrir sin conexión').waitFor({timeout:60000});await context.setOffline(true);await page.goto(origin+base+'?project=legacy');await page.locator('.saved').getByText('Guardado localmente').waitFor();await page.getByRole('button',{name:'Asistente',exact:true}).click();await page.getByText('Transcribir una grabación local (experimental)').click();await page.getByLabel('Modelo local Whisper base q5_1').setInputFiles(resolve(model));await page.getByLabel('Grabación WAV local').setInputFiles(resolve(audio));const start=Date.now();await page.getByRole('button',{name:'Transcribir grabación'}).click();await page.getByLabel('Transcripción editable').waitFor({timeout:190000});const text=await page.getByLabel('Transcripción editable').inputValue();if(!text||process.env.REWIND_TEST_VOICE_EXPECT&&!text.toLowerCase().includes(process.env.REWIND_TEST_VOICE_EXPECT.toLowerCase()))throw Error('Transcripción no esperada');if(errors.length||external.length)throw Error(JSON.stringify({errors,external}));console.log('OK: inferencia local sin conexión en subruta, milisegundos:',Date.now()-start,'texto:',text);await context.close();
}finally{await browser?.close();await new Promise((resolveClose,reject)=>server.httpServer.close(err=>err?reject(err):resolveClose()));}
