import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';
import {ALL_FORMATS,BlobSource,Input} from 'mediabunny';

async function waitSaved(page:import('@playwright/test').Page){await expect(page.locator('.saved')).toContainText('Guardado');}
async function home(page:import('@playwright/test').Page){await page.goto('/');await expect(page.getByRole('button',{name:'Crear proyecto'})).toBeEnabled();}

test('crea proyectos distintos con formato y fps elegidos, y los vuelve a abrir',async({page})=>{
 await home(page);await page.getByLabel('Nombre del proyecto').fill('Vertical 60');await page.getByLabel('Formato del lienzo').selectOption('vertical');await page.getByLabel('Fotogramas por segundo').selectOption('60');
 await page.getByRole('button',{name:'Crear proyecto'}).click();await page.waitForURL(/\?project=/);await waitSaved(page);
 const first=page.url(),config=await page.evaluate(()=>new Promise<{width:number;height:number;fps:number}>((resolve,reject)=>{const r=indexedDB.open('rewind-editor');r.onsuccess=()=>{const db=r.result,id=new URLSearchParams(location.search).get('project'),tx=db.transaction('projects'),q=tx.objectStore('projects').get(`project:${id}:current`);tx.oncomplete=()=>{db.close();resolve(q.result);};tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error);}));
 expect(config).toMatchObject({name:'Vertical 60',width:1080,height:1920,fps:60});await expect(page.locator('.timeline-clip')).toHaveCount(0);
 await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Vertical 60'})).toBeVisible();
 await page.getByLabel('Nombre del proyecto').fill('Cuadrado 24');await page.getByLabel('Formato del lienzo').selectOption('square');await page.getByLabel('Fotogramas por segundo').selectOption('24');await page.getByRole('button',{name:'Crear proyecto'}).click();await page.waitForURL(/\?project=/);await waitSaved(page);expect(page.url()).not.toBe(first);
 await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Cuadrado 24');await page.getByRole('button',{name:'Volver a proyectos'}).click();
 await expect(page.getByRole('link',{name:'Abrir proyecto Cuadrado 24'})).toBeVisible();await expect(page.getByRole('link',{name:'Abrir proyecto Vertical 60'})).toBeVisible();
 await page.getByRole('link',{name:'Abrir proyecto Vertical 60'}).click();await waitSaved(page);expect(page.url()).toBe(first);await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Vertical 60');
});

test('el botón de prueba abre un video en la línea de tiempo y lo conserva',async({page})=>{
 await home(page);await page.getByRole('button',{name:'Probar con el video incluido'}).click();await page.waitForURL(/\?project=/);await waitSaved(page);
 await expect(page.locator('.timeline-clip.video')).toHaveCount(1);await expect(page.getByRole('button',{name:'Añadir movimiento.webm',exact:true})).toBeVisible();
 await expect(page.locator('video.preview-media')).toBeVisible();const url=page.url();await page.reload();await waitSaved(page);await expect(page.locator('.timeline-clip.video')).toHaveCount(1);
 await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'})).toBeVisible();await page.getByRole('link',{name:'Abrir proyecto Proyecto de prueba'}).click();await waitSaved(page);expect(page.url()).toBe(url);await expect(page.locator('.timeline-clip.video')).toHaveCount(1);
});

test('no crea proyectos con nombre vacío',async({page})=>{await home(page);await page.getByLabel('Nombre del proyecto').fill('   ');await expect(page.getByRole('button',{name:'Crear proyecto'})).toBeDisabled();});
test('ofrece el proyecto anterior sin sustituir sus datos',async({page})=>{await page.goto('/?project=legacy');await waitSaved(page);await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Un buen comienzo'})).toBeVisible();await page.getByRole('link',{name:'Abrir proyecto Un buen comienzo'}).click();await waitSaved(page);await expect(page.locator('.timeline-clip.image')).toHaveCount(1);});
test('el acceso a proyectos está visible en móvil',async({page})=>{await page.setViewportSize({width:390,height:844});await home(page);await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await expect(page.getByRole('button',{name:'Volver a proyectos'})).toBeVisible();await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('heading',{name:'Nuevo proyecto'})).toBeVisible();});
test('identificadores inválidos muestran inicio sin abrir otro proyecto',async({page})=>{await page.goto('/?project=../../current');await expect(page.getByRole('alert')).toContainText('no es válido');await expect(page.getByRole('heading',{name:'Nuevo proyecto'})).toBeVisible();});
test('la pantalla inicial no presenta infracciones axe graves o críticas',async({page})=>{await home(page);const results=await new AxeBuilder({page}).analyze();expect(results.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);});

test('renombrar un proyecto actualiza su tarjeta al guardarlo',async({page})=>{
 await home(page);await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);const field=page.getByRole('textbox',{name:'Nombre del proyecto'});await field.fill('Mi película');
 await expect(page.locator('.saved')).toContainText('Guardando');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Mi película'})).toBeVisible();
});

test('cancelar o confirmar eliminación no modifica los demás proyectos',async({page})=>{
 await home(page);await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();
 await page.getByLabel('Nombre del proyecto').fill('Otro');await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Otro'})).toBeVisible();
 page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'Eliminar proyecto Otro'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Otro'})).toBeVisible();
 test.skip(!(await page.evaluate(()=>!!navigator.locks)),'No hay Web Locks para borrar proyectos de forma segura.');
 page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Eliminar proyecto Otro'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Otro'})).toHaveCount(0);await expect(page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();
 await page.reload();await expect(page.getByRole('link',{name:'Abrir proyecto Otro'})).toHaveCount(0);await expect(page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();
});

test('no elimina un proyecto si otra pestaña está editando',async({page,context})=>{
 await home(page);test.skip(!(await page.evaluate(()=>!!navigator.locks)),'No hay Web Locks.');await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);
 const other=await context.newPage();await other.goto('/');await expect(other.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();other.once('dialog',dialog=>dialog.accept());await other.getByRole('button',{name:'Eliminar proyecto Mi nuevo proyecto'}).click();await expect(other.getByRole('alert')).toContainText('otra pestaña');await expect(other.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Mi nuevo proyecto');
});

test('no elimina proyectos si el navegador no permite coordinar pestañas',async({page})=>{
 await page.addInitScript(()=>Object.defineProperty(navigator,'locks',{value:undefined,configurable:true}));await home(page);await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Eliminar proyecto Mi nuevo proyecto'}).click();await expect(page.getByRole('alert')).toContainText('no permite coordinar pestañas');await expect(page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();
});

test('la lista con proyectos no presenta infracciones axe graves o críticas',async({page})=>{
 await home(page);await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Mi nuevo proyecto'})).toBeVisible();const result=await new AxeBuilder({page}).analyze();expect(result.violations.filter(v=>v.impact==='critical'||v.impact==='serious')).toEqual([]);
});

test('avisa antes de salir con cambios pendientes y permite permanecer',async({page})=>{
 await home(page);await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill('Cambio pendiente');
 page.once('dialog',dialog=>dialog.dismiss());await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Cambio pendiente');
 await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Volver a proyectos'}).click();await expect(page.getByRole('link',{name:'Abrir proyecto Cambio pendiente'})).toBeVisible();
});

test('una cuota insuficiente no crea proyecto ni deja el video guardado',async({page})=>{
 await page.addInitScript(()=>{const original=IDBObjectStore.prototype.add;IDBObjectStore.prototype.add=function(value,key){if(typeof key==='string'&&key.startsWith('project:'))throw new DOMException('sin cuota','QuotaExceededError');return original.call(this,value,key!);};});
 await home(page);await page.getByRole('button',{name:'Probar con el video incluido'}).click();await expect(page.getByRole('alert')).toContainText('No hay espacio suficiente');await expect(page.getByRole('heading',{name:'Nuevo proyecto'})).toBeVisible();
 const records=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('rewind-editor');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
  const keys=await new Promise<IDBValidKey[]>((resolve,reject)=>{const tx=db.transaction('assets'),r=tx.objectStore('assets').getAllKeys();tx.oncomplete=()=>resolve(r.result);tx.onabort=()=>reject(tx.error);});db.close();
  const files:string[]=[];if(typeof navigator.storage?.getDirectory==='function'){try{const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('assets');for await(const [name] of dir.entries())files.push(name);}catch(error){if(!(error instanceof DOMException&&error.name==='NotFoundError'))throw error;}}
  return {keys,files};
 });expect(records.keys).toHaveLength(0);expect(records.files).toHaveLength(0);await expect(page.getByRole('link',{name:/Abrir proyecto/})).toHaveCount(0);
});

test('el formato vertical se ofrece como resolución predeterminada de exportación',async({page})=>{
 await home(page);await page.getByLabel('Formato del lienzo').selectOption('vertical');await page.getByRole('button',{name:'Crear proyecto'}).click();await waitSaved(page);await page.getByRole('button',{name:'Exportar',exact:true}).click();await expect(page.getByLabel('Resolución')).toHaveValue('1920');await expect(page.getByLabel('Resolución').locator('option:checked')).toContainText('1080 × 1920');
});

test('la prueba incluida se puede recortar y exportar desde el inicio',async({page,browserName})=>{
 test.skip(browserName!=='chromium','La inspección binaria de esta ruta se ejecuta en Chromium.');test.setTimeout(90_000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await home(page);
 const supported=await page.evaluate(async()=>{if(typeof VideoEncoder==='undefined')return false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3_000_000})).supported)return true;}catch{}return false;});test.skip(!supported,'No hay VP8/VP9 para esta resolución.');
 await page.getByRole('button',{name:'Probar con el video incluido'}).click();await waitSaved(page);await page.locator('.timeline-clip.video').click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Resolución').selectOption('720');const [download]=await Promise.all([page.waitForEvent('download',{timeout:60_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
 const bytes=await readFile((await download.path())!);expect(bytes.length).toBeGreaterThan(1000);const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});
 try{const video=await input.getPrimaryVideoTrack();expect(video).toBeTruthy();expect(await video!.getCodedWidth()).toBe(1280);expect(await video!.getCodedHeight()).toBe(720);expect(await input.computeDuration()).toBeLessThan(1.2);}finally{input.dispose();}
});
