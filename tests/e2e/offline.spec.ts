import {test,expect} from '@playwright/test';
import {spawn,type ChildProcess} from 'node:child_process';
import {createServer} from 'node:net';
import {resolve} from 'node:path';
import {existsSync,statSync,readFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ALL_FORMATS,BlobSource,Input} from 'mediabunny';

async function freePort(){return new Promise<number>((resolvePort,reject)=>{const s=createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const address=s.address();if(!address||typeof address==='string'){s.close();reject(Error('Sin puerto'));return;}const port=address.port;s.close(()=>resolvePort(port));});});}
async function startPreview(port:number):Promise<ChildProcess>{
 const child=spawn(process.execPath,[resolve('node_modules/vite/bin/vite.js'),'preview','--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:['ignore','pipe','pipe']});
 await new Promise<void>((resolveStart,reject)=>{let log='',done=false;const timer=setTimeout(()=>finish(Error(`No arrancó la vista de producción: ${log}`)),20_000);const finish=(error?:Error)=>{if(done)return;done=true;clearTimeout(timer);child.stdout?.off('data',read);child.stderr?.off('data',read);child.off('exit',exit);if(error){child.kill('SIGTERM');reject(error);}else resolveStart();};const read=(data:Buffer)=>{log+=data.toString();if(log.includes('127.0.0.1:'))finish();};const exit=()=>finish(Error(`La vista terminó: ${log}`));child.stdout?.on('data',read);child.stderr?.on('data',read);child.once('exit',exit);child.once('error',finish);});
 return child;
}
async function stopPreview(child:ChildProcess){if(child.exitCode!==null||child.signalCode!==null)return;await new Promise<void>(resolveStop=>{child.once('exit',()=>resolveStop());child.kill('SIGTERM');});}

test('abre, edita y conserva el video incluido sin red ni servidor después de prepararse',async({browser,browserName})=>{
 test.setTimeout(120_000);expect(existsSync(resolve('dist/sw.js')),'Ejecuta npm run build antes de las pruebas sin conexión').toBe(true);
 const port=await freePort(),server=await startPreview(port),context=await browser.newContext({acceptDownloads:true});
 const external:string[]=[];context.on('request',request=>{const url=new URL(request.url());if((url.protocol==='https:'||url.protocol==='http:') && url.origin!==`http://127.0.0.1:${port}`)external.push(url.origin);});
 try{
  await context.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));let page=await context.newPage();
  await page.goto(`http://127.0.0.1:${port}/?project=legacy`);await expect(page.locator('.saved')).toContainText('Guardado');
  await expect(page.locator('.offline-state')).toContainText('preparada para abrir sin conexión',{timeout:45_000});
  const cached=await page.evaluate(async()=>{const names=await caches.keys();const name=names.find(n=>n.startsWith('rewind-shell-'));if(!name)throw Error('No hay caché');return (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname);});
  expect(cached).toContain('/demo/movimiento.webm');expect(cached.some(p=>p.includes('/assets/export-'))).toBe(true);
  // El servidor se detiene realmente en todos los motores. En WebKit no se fuerza además
  // setOffline: esa simulación puede bloquear la navegación antes de activar el worker.
  await stopPreview(server);if(browserName!=='webkit')await context.setOffline(true);await page.close();page=await context.newPage();await page.goto(`http://127.0.0.1:${port}/?project=legacy`);await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.preview-media')).toBeVisible();
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await expect(page.getByRole('status')).toContainText('listo para usar',{timeout:25_000});
  await page.getByRole('button',{name:'Añadir movimiento.webm',exact:true}).click();await expect(page.locator('.timeline-clip.video')).toHaveCount(1);
  await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.getByRole('button',{name:'Añadir movimiento.webm',exact:true})).toBeVisible();
  const files=await page.evaluate(async()=>{const name=(await caches.keys()).find(n=>n.startsWith('rewind-shell-'))!;return (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname);});
  expect(files).toEqual(cached);
  const supports=browserName==='chromium' && await page.evaluate(async()=>{if(typeof VideoEncoder==='undefined')return false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)return true;}catch{}return false;});
  if(supports){await page.getByRole('button',{name:'Exportar',exact:true}).click();const [file]=await Promise.all([page.waitForEvent('download',{timeout:90_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);expect(file.suggestedFilename()).toBe('Proyecto-sin-titulo.webm');const path=(await file.path())!;expect(await file.failure()).toBeNull();expect(statSync(path).size).toBeGreaterThan(1000);const input=new Input({source:new BlobSource(new Blob([readFileSync(path)])),formats:ALL_FORMATS});try{expect(await input.getPrimaryVideoTrack()).not.toBeNull();expect(await input.computeDuration()).toBeLessThan(1.2);}finally{input.dispose();}}
  expect(external).toEqual([]);
 }finally{await context.close();await stopPreview(server);}
});

test('reabre el proyecto guardado tras cerrar el navegador y el servidor',async({playwright,browserName})=>{
 test.skip(browserName!=='chromium','Prueba de reinicio persistente realizada en Chromium.');test.setTimeout(120_000);
 const port=await freePort(),server=await startPreview(port),profile=mkdtempSync(join(tmpdir(),'rewind-offline-profile-'));
 const options={headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']};
 let context:Awaited<ReturnType<typeof playwright.chromium.launchPersistentContext>>|undefined;
 try{
  context=await playwright.chromium.launchPersistentContext(profile,options);let page=context.pages()[0]??await context.newPage();await page.goto(`http://127.0.0.1:${port}/?project=legacy`);
  await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.offline-state')).toContainText('preparada para abrir sin conexión',{timeout:45_000});
  await page.getByRole('button',{name:'Cargar video de prueba incluido'}).click();await expect(page.getByRole('status')).toContainText('listo para usar',{timeout:25_000});
  await page.getByRole('button',{name:'Añadir movimiento.webm',exact:true}).click();await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.locator('.saved')).toContainText('Guardado');
  await context.close();context=undefined;await stopPreview(server);
  context=await playwright.chromium.launchPersistentContext(profile,options);await context.setOffline(true);page=context.pages()[0]??await context.newPage();await page.goto(`http://127.0.0.1:${port}/?project=legacy`);
  await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.getByRole('button',{name:'Añadir movimiento.webm',exact:true})).toBeVisible();
 }finally{if(context)await context.close();await stopPreview(server);rmSync(profile,{recursive:true,force:true});}
});

test('la pantalla de proyectos crea y reabre el video incluido sin servidor',async({browser,browserName})=>{
 test.setTimeout(120_000);const port=await freePort(),server=await startPreview(port),context=await browser.newContext();
 try{
  await context.addInitScript(()=>{
   const records:string[]=[];(window as unknown as {offlineRegisterLog:string[]}).offlineRegisterLog=records;
   const original=navigator.serviceWorker?.register?.bind(navigator.serviceWorker);
   if(original)navigator.serviceWorker.register=(...args)=>{records.push('start');try{const result=original(...args);void result.then(()=>records.push('resolved'),error=>records.push(`rejected:${error?.name}:${error?.message}`));return result;}catch(error){records.push(`thrown:${String(error)}`);throw error;}};
  });
  let page=await context.newPage();await page.goto(`http://127.0.0.1:${port}/`);
  try{await expect(page.locator('.home-offline')).toContainText('preparada para abrir sin conexión',{timeout:45_000});}
  catch(error){
   const diagnostic=await page.evaluate(async()=>{
    const registrations=await navigator.serviceWorker.getRegistrations(),cache=await caches.open('rewind-diagnostic');
    let errors:string[]=[];try{
     const source=await (await fetch('/sw.js',{cache:'no-store'})).text(),match=source.match(/const FILES = (\[.*\]);/);
     if(!match)errors.push('sin listado');else for(const path of JSON.parse(match[1]) as string[]){try{await cache.add(new URL(path,location.origin).href);}catch(error){errors.push(`${path}:${String(error)}`);}}
    }catch(error){errors.push(String(error));}finally{await caches.delete('rewind-diagnostic');}
    return {secure:window.isSecureContext,online:navigator.onLine,log:(window as unknown as {offlineRegisterLog:string[]}).offlineRegisterLog,controller:navigator.serviceWorker.controller?.state,registrations:registrations.map(r=>({scope:r.scope,active:r.active?.state,installing:r.installing?.state,waiting:r.waiting?.state,script:r.active?.scriptURL??r.installing?.scriptURL??r.waiting?.scriptURL})),caches:await caches.keys(),video:document.querySelector('video')?.networkState,errors};
   });
   throw new Error(`Diagnóstico de preparación offline: ${JSON.stringify(diagnostic)}; ${String(error)}`);
  }
  await page.getByRole('button',{name:'Probar con el video incluido'}).click();await page.waitForURL(/\?project=/);await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.timeline-clip.video')).toHaveCount(1);
  await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'})).toBeVisible();
  await stopPreview(server);if(browserName!=='webkit')await context.setOffline(true);await page.close();page=await context.newPage();await page.goto(`http://127.0.0.1:${port}/`);
  await expect(page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'})).toBeVisible();await page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'}).click();
  await expect(page.locator('.saved')).toContainText('Guardado');await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.locator('video.preview-media')).toBeVisible();
 }finally{await context.close();await stopPreview(server);}
});
