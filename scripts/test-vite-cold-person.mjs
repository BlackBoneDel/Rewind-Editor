// Servidor Vite con caché nueva: detecta recargas durante el primer uso del worker.
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const cache=await mkdtemp(join(tmpdir(),'rewind-vite-cold-'));
const server=await createServer({cacheDir:cache,clearScreen:false,server:{host:'0.0.0.0',port:0}});
let browser;
try{
 await server.listen();const addr=server.httpServer.address();if(!addr||typeof addr==='string')throw Error('Sin puerto de prueba');
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
 const page=await browser.newPage();page.setDefaultTimeout(30000);
 const events=[];page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')events.push(`${m.type()}: ${m.text()}`);});page.on('pageerror',e=>events.push(`error: ${e.message}`));
 await page.addInitScript(()=>{sessionStorage.setItem('rewind-cold-loads',String(Number(sessionStorage.getItem('rewind-cold-loads')||0)+1));Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});});
 await page.goto(`http://127.0.0.1:${addr.port}/`);await page.getByRole('button',{name:'Crear proyecto'}).click();await page.locator('.saved').getByText('Guardado localmente').waitFor();
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await chooser.setFiles(resolve('tests/fixtures/astronaut.png'));await page.locator('.timeline-clip.image').click();await page.getByText('Separar persona con IA (experimental)',{exact:true}).click();
 const before=await page.evaluate(()=>sessionStorage.getItem('rewind-cold-loads'));await page.getByRole('button',{name:'Analizar persona localmente'}).click();
 try{await page.getByAltText('Vista previa de persona separada').waitFor({timeout:30000});}catch(e){throw Error(`Sin vista previa; cargas antes/después ${before}/${await page.evaluate(()=>sessionStorage.getItem('rewind-cold-loads'))}; consola ${JSON.stringify(events)}; ${e}`);}
 const after=await page.evaluate(()=>sessionStorage.getItem('rewind-cold-loads'));if(before!==after)throw Error(`La página se recargó durante el análisis: ${before}/${after}`);
 console.log('OK: primera segmentación con caché Vite nueva, sin recarga.');
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true});}
