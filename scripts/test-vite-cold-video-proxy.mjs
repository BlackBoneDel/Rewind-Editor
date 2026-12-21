// Comprueba el primer uso del worker de vídeo con la caché Vite recién creada.
import {createServer} from 'vite';
import {chromium} from '@playwright/test';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
const cache=await mkdtemp(join(tmpdir(),'rewind-vite-video-'));
const server=await createServer({cacheDir:cache,clearScreen:false,server:{host:'0.0.0.0',port:0}});
let browser;
try{
 await server.listen();const addr=server.httpServer.address();if(!addr||typeof addr==='string')throw Error('Sin puerto de prueba');
 browser=await chromium.launch({headless:true,...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']}: {})});
 const page=await browser.newPage();page.setDefaultTimeout(30000);const events=[];page.on('console',m=>{if(m.type()==='error'||m.type()==='warning')events.push(`${m.type()}: ${m.text()}`);});page.on('pageerror',e=>events.push(`error: ${e.message}`));
 await page.addInitScript(()=>sessionStorage.setItem('rewind-cold-loads',String(Number(sessionStorage.getItem('rewind-cold-loads')||0)+1)));
 await page.goto(`http://127.0.0.1:${addr.port}/`);await page.getByRole('button',{name:'Crear proyecto'}).click();await page.locator('.saved').getByText('Guardado localmente').waitFor();
 const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Importar y añadir a la línea de tiempo'}).click()]);await chooser.setFiles(resolve('tests/fixtures/proxy-silent.webm'));await page.locator('.timeline-clip.video').waitFor();
 const before=await page.evaluate(()=>sessionStorage.getItem('rewind-cold-loads'));await page.getByRole('button',{name:'Crear vídeo ligero de proxy-silent.webm'}).click();
 try{await page.getByText('Vídeo ligero listo: proxy-silent.webm').waitFor({timeout:120000});}catch(e){throw Error(`Sin vídeo ligero; cargas antes/después ${before}/${await page.evaluate(()=>sessionStorage.getItem('rewind-cold-loads'))}; consola ${JSON.stringify(events)}; ${e}`);}
 const after=await page.evaluate(()=>sessionStorage.getItem('rewind-cold-loads'));if(before!==after)throw Error(`La página se recargó durante la conversión: ${before}/${after}`);
 console.log('OK: primer vídeo ligero con caché Vite nueva, sin recarga.');
}finally{await browser?.close();await server.close();await rm(cache,{recursive:true,force:true});}
