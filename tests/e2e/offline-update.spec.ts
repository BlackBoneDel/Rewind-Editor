import {test,expect} from '@playwright/test';
import {createServer} from 'node:http';
import {readFileSync,readdirSync} from 'node:fs';
import {extname,join,relative,resolve,sep} from 'node:path';

/** Servidor local de prueba: permite rechazar un recurso durante una actualización. */
async function startVersionedServer(){
 const root=resolve('dist'),files=new Map<string,Buffer>();
 const walk=(dir:string)=>{for(const e of readdirSync(dir,{withFileTypes:true})){const path=join(dir,e.name);if(e.isDirectory())walk(path);else if(e.isFile())files.set('/'+relative(root,path).split(sep).join('/'),readFileSync(path));}};walk(root);
 let version='first',fail=false;
 const server=createServer((req,res)=>{
  const path=new URL(req.url??'/', 'http://localhost').pathname,content=files.get(path==='/'?'/index.html':path);
  res.setHeader('Cross-Origin-Opener-Policy','same-origin');res.setHeader('Cross-Origin-Embedder-Policy','require-corp');res.setHeader('Cache-Control','no-store');
  if(fail&&path==='/demo/movimiento.webm'){res.writeHead(503);res.end();return;}
  if(!content){res.writeHead(404);res.end();return;}
  const mime:Record<string,string>={'.html':'text/html','.js':'text/javascript','.css':'text/css','.jpg':'image/jpeg','.webm':'video/webm','.txt':'text/plain'};
  res.setHeader('Content-Type',mime[extname(path==='/'?'/index.html':path)]??'application/octet-stream');
  if(path==='/sw.js'){const worker=content.toString().replace(/(const CACHE_NAME = CACHE_PREFIX \+ )"[^"]+";/,`$1${JSON.stringify(version)};`);res.end(worker);}else res.end(content);
 });
 await new Promise<void>((ok,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>ok());});const address=server.address();if(!address||typeof address==='string')throw Error('Sin puerto');
 return {url:`http://127.0.0.1:${address.port}/`,set:(v:string,f:boolean)=>{version=v;fail=f;},close:()=>new Promise<void>((ok,reject)=>server.close(error=>error?reject(error):ok()))};
}

test('una actualización incompleta conserva la versión anterior y espera con pestañas abiertas',async({browser,browserName})=>{
 test.skip(browserName!=='chromium','La actualización transaccional se comprueba en Chromium.');test.setTimeout(120_000);
 const server=await startVersionedServer(),context=await browser.newContext();
 try{
  const page=await context.newPage();await page.goto(`${server.url}?project=legacy`);await expect(page.locator('.offline-state')).toContainText('preparada para abrir sin conexión',{timeout:45_000});await page.reload();
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  const cacheNames=()=>page.evaluate(async()=>(await caches.keys()).filter(n=>n.startsWith('rewind-shell-')).sort());
  const old=await cacheNames();expect(old).toHaveLength(1);
  const update=()=>page.evaluate(async()=>{
   const registration=(await navigator.serviceWorker.getRegistration())!;
   const result=new Promise<string>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('No llegó la actualización')),30_000);registration.addEventListener('updatefound',()=>{const worker=registration.installing!;const check=()=>{if(worker.state==='installed'||worker.state==='redundant'){clearTimeout(timer);resolve(worker.state);}};worker.addEventListener('statechange',check);check();},{once:true});});
   try{await registration.update();}catch{/* La instalación fallida puede rechazar update(). */}return result;
  });
  server.set('second',true);expect(await update()).toBe('redundant');expect(await cacheNames()).toEqual(old);
  expect(await page.evaluate(async()=>(await fetch('/demo/movimiento.webm')).ok)).toBe(true);
  server.set('third',false);expect(await update()).toBe('installed');const both=await cacheNames();expect(both).toHaveLength(2);expect(both).toContain(old[0]);
  expect(await page.evaluate(async()=>!!(await navigator.serviceWorker.getRegistration())?.waiting)).toBe(true);
  await expect(page.locator('.preview-media')).toBeVisible();
  // Tras cerrar la última pestaña controlada puede activarse la nueva versión.
  await page.close();const reopened=await context.newPage();await reopened.goto(`${server.url}?project=legacy`);
  await expect.poll(async()=>reopened.evaluate(async()=>({waiting:!!(await navigator.serviceWorker.getRegistration())?.waiting,caches:(await caches.keys()).filter(n=>n.startsWith('rewind-shell-')).length})),{timeout:20_000}).toEqual({waiting:false,caches:1});
  expect((await reopened.evaluate(async()=>await caches.keys())).filter(n=>n.startsWith('rewind-shell-'))).not.toContain(old[0]);
  await expect(reopened.locator('.preview-media')).toBeVisible();
 }finally{await context.close();await server.close();}
});
