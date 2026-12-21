import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';

test('copia autocontenida restaura proyecto y medios tras recargar',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Añadir coast.jpg',exact:true}).click();await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);
  expect(download.suggestedFilename()).toMatch(/\.rewindpack$/);const path=await download.path();expect(path).toBeTruthy();
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.timeline-clip')).toHaveCount(0);
  await page.locator('input[accept^=".rewindpack"]').setInputFiles(path!);
  await expect(page.getByRole('status')).toContainText('Copia restaurada');await expect(page.locator('.timeline-clip.image')).toHaveCount(2);
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();
  await expect(page.locator('.timeline-clip.image')).toHaveCount(2);await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  await expect(page.locator('.preview-media')).toBeVisible();
});

test('rechaza copias dañadas sin reemplazar el proyecto',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const name=page.getByRole('textbox',{name:'Nombre del proyecto'});await name.fill('Proyecto conservado');
  const wouldWarn=await page.evaluate(()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;});expect(wouldWarn).toBe(true);
  await expect(page.locator('.saved')).toContainText('Guardado');
  const clean=await page.evaluate(()=>{const event=new Event('beforeunload',{cancelable:true});window.dispatchEvent(event);return event.defaultPrevented;});expect(clean).toBe(false);
  await page.locator('input[accept^=".rewindpack"]').setInputFiles({name:'corrupto.rewindpack',mimeType:'application/octet-stream',buffer:Buffer.from('una copia dañada')});
  await expect(page.getByRole('status')).toContainText('Copia de seguridad:');await expect(name).toHaveValue('Proyecto conservado');await expect(page.locator('.timeline-clip')).toHaveCount(2);
});

test('una segunda pestaña no sobrescribe el proyecto y puede adquirir el bloqueo',async({page,context})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill('Primera pestaña');await expect(page.locator('.saved')).toContainText('Guardado');
  const other=await context.newPage();await other.goto('/?project=legacy');await expect(other.getByRole('dialog',{name:'Protección del proyecto'})).toContainText('otra pestaña');
  await page.close();await other.getByRole('button',{name:'Recargar'}).click();await expect(other.getByRole('dialog',{name:'Protección del proyecto'})).toBeHidden();
  await expect(other.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue('Primera pestaña');
});

test('advierte cuando falla la cuota al importar un medio',async({page})=>{
  await page.goto('/?project=legacy');test.skip(!(await page.evaluate(()=>typeof FileSystemFileHandle!=='undefined' && 'createWritable' in FileSystemFileHandle.prototype)),'No hay escritura OPFS en este navegador.');
  await page.addInitScript(()=>{if(typeof FileSystemFileHandle!=='undefined')Object.defineProperty(FileSystemFileHandle.prototype,'createWritable',{value:()=>Promise.reject(new DOMException('quota','QuotaExceededError')),configurable:true});});
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('status')).toContainText('No hay espacio suficiente');await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toHaveCount(0);
});

test('sin Web Locks advierte que no se coordinan las pestañas',async({page})=>{
  await page.addInitScript(()=>{Object.defineProperty(navigator,'locks',{value:undefined,configurable:true});});
  await page.goto('/?project=legacy');await expect(page.getByRole('status')).toContainText('una sola pestaña');await expect(page.locator('.preview-media')).toBeVisible();
});

test('no sobrescribe un proyecto almacenado inválido',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result;const tx=db.transaction('projects','readwrite');tx.objectStore('projects').put({version:999,name:'proyecto dañado'},'current');tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};r.onerror=()=>reject(r.error);}));
  await page.reload();await expect(page.getByRole('alert')).toContainText('no se sobrescribirá');
  await page.waitForTimeout(800);
  const stored=await page.evaluate(()=>new Promise<unknown>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result;const req=db.transaction('projects').objectStore('projects').get('current');req.onsuccess=()=>{resolve(req.result);db.close();};req.onerror=()=>reject(req.error);};r.onerror=()=>reject(r.error);}));
  expect(stored).toEqual({version:999,name:'proyecto dañado'});
});

test('un fallo de cuota al restaurar no reemplaza el proyecto actual',async({page})=>{
  await page.goto('/?project=legacy');test.skip(!(await page.evaluate(()=>typeof FileSystemFileHandle!=='undefined' && 'createWritable' in FileSystemFileHandle.prototype)),'No hay escritura OPFS en este navegador.');
  await page.addInitScript(()=>{if(typeof FileSystemFileHandle==='undefined')return;const original=FileSystemFileHandle.prototype.createWritable;FileSystemFileHandle.prototype.createWritable=function(...args){if((window as unknown as {failRestore:boolean}).failRestore)return Promise.reject(new DOMException('quota','QuotaExceededError'));return original.apply(this,args);};});
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);const path=(await download.path())!;
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();await expect(page.locator('.timeline-clip')).toHaveCount(0);
  await page.evaluate(()=>{(window as unknown as {failRestore:boolean}).failRestore=true;});await page.locator('input[accept^=".rewindpack"]').setInputFiles(path);
  await expect(page.getByRole('status')).toContainText('No hay espacio suficiente');await expect(page.locator('.timeline-clip')).toHaveCount(0);
});

test('no vincula un audio demasiado corto para los clips del proyecto',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  const stream=await json.createReadStream();const chunks:Buffer[]=[];for await(const c of stream)chunks.push(Buffer.from(c));const project=JSON.parse(Buffer.concat(chunks).toString());
  project.assets.push({id:'missing-audio',name:'missing.wav',kind:'audio',duration:5,mime:'audio/wav',size:1});
  project.clips.push({id:'audio-clip',assetId:'missing-audio',kind:'audio',trackId:'audio-1',start:0,duration:5,offset:0,name:'missing.wav',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1});
  await page.locator('input[accept^=".json"]').setInputFiles({name:'missing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.getByRole('status')).toContainText('Proyecto abierto');await page.getByRole('button',{name:'Audio',exact:true}).first().click();
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await chooser.setFiles(resolve('tests/fixtures/tono.wav'));
  await expect(page.getByRole('status')).toContainText('demasiado corto');await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await page.locator('.timeline-clip.audio').click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('0.5');
  const [retry]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await retry.setFiles(resolve('tests/fixtures/tono.wav'));
  await expect(page.getByRole('status')).toContainText('Archivo vinculado');await expect(page.getByRole('button',{name:'Vincular'})).toHaveCount(0);
  await page.getByRole('button',{name:'Deshacer',exact:true}).click();await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await page.getByRole('button',{name:'Rehacer',exact:true}).click();await expect(page.getByRole('button',{name:'Vincular'})).toHaveCount(0);
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await page.getByRole('button',{name:'Audio',exact:true}).first().click();
  await expect(page.getByRole('button',{name:'Añadir missing.wav',exact:true})).toBeVisible();
});


for(const undo of [false,true])test(`no añade un archivo si el proyecto cambia${undo?' y se deshace':''} durante una importación asíncrona`,async({page})=>{
  await page.goto('/?project=legacy');test.skip(!(await page.evaluate(()=>typeof FileSystemFileHandle!=='undefined' && 'createWritable' in FileSystemFileHandle.prototype)),'No hay escritura OPFS en este navegador.');
  await page.addInitScript(()=>{
    const original=FileSystemFileHandle.prototype.createWritable;
    FileSystemFileHandle.prototype.createWritable=async function(...args){
      const w=window as unknown as {holdWrites:boolean;writeStarted:boolean;releaseWrite:()=>void};
      if(w.holdWrites){w.writeStarted=true;await new Promise<void>(resolve=>{w.releaseWrite=resolve;});}
      return original.apply(this,args);
    };
  });
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.evaluate(()=>{(window as unknown as {holdWrites:boolean}).holdWrites=true;});
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await page.waitForFunction(()=>(window as unknown as {writeStarted:boolean}).writeStarted===true);
  await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill('Proyecto modificado');if(undo)await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await page.evaluate(()=>{(window as unknown as {releaseWrite:()=>void}).releaseWrite();});
  await expect(page.getByRole('status')).toContainText('cambió durante la importación');
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toHaveCount(0);
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue(undo?'Un buen comienzo':'Proyecto modificado');
});

for(const undo of [false,true])test(`no aplica una vinculación si el proyecto cambia${undo?' y se deshace':''} mientras se inspecciona el archivo`,async({page})=>{
  await page.addInitScript(()=>{
    const original=window.createImageBitmap;
    window.createImageBitmap=async function(...args:Parameters<typeof createImageBitmap>){
      const w=window as unknown as {holdInspect:boolean;inspectStarted:boolean;releaseInspect:()=>void};
      if(w.holdInspect){w.inspectStarted=true;await new Promise<void>(resolve=>{w.releaseInspect=resolve;});}
      return original(...args);
    } as typeof createImageBitmap;
  });
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  const stream=await json.createReadStream();const chunks:Buffer[]=[];for await(const c of stream)chunks.push(Buffer.from(c));const project=JSON.parse(Buffer.concat(chunks).toString());
  project.assets[0].id='missing-image';project.assets[0].demo=false;project.clips[0].assetId='missing-image';
  await page.locator('input[accept^=".json"]').setInputFiles({name:'missing.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();await page.evaluate(()=>{(window as unknown as {holdInspect:boolean}).holdInspect=true;});
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.getByRole('button',{name:'Vincular'}).click()]);await chooser.setFiles(resolve('public/demo/coast.jpg'));
  await page.waitForFunction(()=>(window as unknown as {inspectStarted:boolean}).inspectStarted===true);
  await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill('Cambio concurrente');if(undo)await page.getByRole('button',{name:'Deshacer',exact:true}).click();
  await page.evaluate(()=>{(window as unknown as {releaseInspect:()=>void}).releaseInspect();});
  await expect(page.getByRole('status')).toContainText('cambió durante la vinculación');await expect(page.getByRole('button',{name:'Vincular'})).toBeVisible();
  await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue(undo?'Un buen comienzo':'Cambio concurrente');
});

test('recupera la versión anterior tras corrupción, conserva el objeto dañado y sobrevive a la recarga',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();await expect(page.locator('.saved')).toContainText('Guardado');
  const name=page.getByRole('textbox',{name:'Nombre del proyecto'});
  const storedName=()=>page.evaluate(()=>new Promise<string|undefined>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('projects'),q=tx.objectStore('projects').get('current');tx.oncomplete=()=>{db.close();resolve(q.result?.name);};tx.onabort=()=>{db.close();reject(tx.error);};};r.onerror=()=>reject(r.error);}));
  await name.fill('Primera versión');await expect.poll(storedName).toBe('Primera versión');await expect(page.locator('.saved')).toContainText('Guardado');
  await name.fill('Segunda versión');await expect.poll(storedName).toBe('Segunda versión');await expect(page.locator('.saved')).toContainText('Guardado');
  const damaged={version:999,name:'estado dañado'};
  await page.evaluate(value=>new Promise<void>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('projects','readwrite');tx.objectStore('projects').put(value,'current');tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error);}),damaged);
  await page.reload();await expect(page.getByRole('alert')).toContainText('no se sobrescribirá');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Recuperar versión anterior guardada'}).click();
  await expect(name).toHaveValue('Primera versión');await expect(page.locator('.saved')).toContainText('Guardado');
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  const archived=await page.evaluate(()=>new Promise<unknown[]>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('projects'),store=tx.objectStore('projects'),all=store.getAll(),keys=store.getAllKeys();tx.oncomplete=()=>{const values=keys.result.flatMap((key,i)=>String(key).startsWith('recovery-')?[all.result[i]]:[]);db.close();resolve(values);};tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error);}));
  expect(archived).toContainEqual(damaged);
  await page.reload();await expect(name).toHaveValue('Primera versión');
});

test('no restaura una copia cuando el proyecto almacenado está protegido',async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);
  await page.evaluate(()=>new Promise<void>((resolve,reject)=>{const r=indexedDB.open('rewind-editor',1);r.onsuccess=()=>{const db=r.result,tx=db.transaction('projects','readwrite');tx.objectStore('projects').put({version:999},'current');tx.oncomplete=()=>{db.close();resolve();};tx.onabort=()=>reject(tx.error);};r.onerror=()=>reject(r.error);}));
  await page.reload();await expect(page.getByRole('alert')).toContainText('no se sobrescribirá');
  await page.locator('input[accept^=".rewindpack"]').setInputFiles((await download.path())!);
  await expect(page.getByRole('status')).toContainText('almacenamiento del proyecto esté protegido');
});

for(const corruption of ['huella contradictoria','recurso desvinculado'] as const){
 test(`rechaza ${corruption} en la copia sin escribir medios ni reemplazar el proyecto`,async({page})=>{
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  await page.locator('input[type=file]').first().setInputFiles(resolve('public/demo/coast.jpg'));
  await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar copia completa'}).click()]);
  const stream=await download.createReadStream(),chunks:Buffer[]=[];for await(const chunk of stream)chunks.push(Buffer.from(chunk));
  const raw=Buffer.concat(chunks),length=raw.readUInt32LE(8),header=JSON.parse(raw.subarray(12,12+length).toString('utf8'));
  header.project.name='No aplicar';const imported=header.project.assets.find((a:{name:string})=>a.name==='coast.jpg');expect(imported).toBeTruthy();
  if(corruption==='huella contradictoria')imported.sha256='0'.repeat(64);else imported.unlinked=true;
  const encoded=Buffer.from(JSON.stringify(header)),len=Buffer.alloc(4);len.writeUInt32LE(encoded.length);const damaged=Buffer.concat([raw.subarray(0,8),len,encoded,raw.subarray(12+length)]);
  const storedAssets=()=>page.evaluate(async()=>{
   const idb=await new Promise<IDBValidKey[]>((resolve,reject)=>{const request=indexedDB.open('rewind-editor',1);request.onsuccess=()=>{const db=request.result,tx=db.transaction('assets'),keys=tx.objectStore('assets').getAllKeys();tx.oncomplete=()=>{db.close();resolve(keys.result);};tx.onabort=()=>{db.close();reject(tx.error);};};request.onerror=()=>reject(request.error);});
   const opfs:string[]=[];if(typeof navigator.storage?.getDirectory==='function'){try{const root=await navigator.storage.getDirectory(),dir=await root.getDirectoryHandle('assets');for await(const [key] of dir.entries())opfs.push(key);}catch(error){if(!(error instanceof DOMException&&error.name==='NotFoundError'))throw error;}}
   return {idb:idb.map(String).sort(),opfs:opfs.sort()};
  });
  const before=await storedAssets();
  await page.locator('input[accept^=".rewindpack"]').setInputFiles({name:'contradictoria.rewindpack',mimeType:'application/octet-stream',buffer:damaged});
  await expect(page.getByRole('status')).toContainText('referencia');await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).not.toHaveValue('No aplicar');expect(await storedAssets()).toEqual(before);
  await expect(page.locator('.saved')).toContainText('Guardado');await page.reload();await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).not.toHaveValue('No aplicar');await expect(page.getByRole('button',{name:'Añadir coast.jpg',exact:true})).toBeVisible();
 });
}

for(const undo of [false,true])test(`no abre JSON tardío si el proyecto cambia${undo?' y se deshace':''} durante su lectura`,async({page,browserName})=>{
 test.skip(browserName!=='chromium','Lectura de JSON simulada en Chromium.');await page.addInitScript(()=>{const original=File.prototype.text;File.prototype.text=function(){if(this.name!=='tardio.rewind.json')return original.call(this);return new Promise((resolve,reject)=>{(window as unknown as {releaseJson:()=>void}).releaseJson=()=>{void original.call(this).then(resolve,reject);};});};});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);const stream=await json.createReadStream(),chunks:Buffer[]=[];for await(const c of stream)chunks.push(Buffer.from(c));const project=JSON.parse(Buffer.concat(chunks).toString());project.name='JSON anterior';await page.locator('input[accept^=".json"]').setInputFiles({name:'tardio.rewind.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});await expect.poll(()=>page.evaluate(()=>typeof (window as unknown as {releaseJson?:()=>void}).releaseJson)).toBe('function');await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill('Edición nueva');if(undo)await page.getByRole('button',{name:'Deshacer',exact:true}).click();await page.evaluate(()=>(window as unknown as {releaseJson:()=>void}).releaseJson());await expect(page.getByRole('status')).toContainText('cambió mientras se abría el archivo');await expect(page.getByRole('textbox',{name:'Nombre del proyecto'})).toHaveValue(undo?'Un buen comienzo':'Edición nueva');
});
