import {expect,test} from '@playwright/test';

test('cancelar una exportación no bloquea el editor',async({page})=>{
  test.setTimeout(90_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const supports=await page.evaluate(async()=>{
    if(typeof VideoEncoder==='undefined')return false;
    if(typeof AudioEncoder!=='undefined')try{await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});}catch{/* el vídeo silencioso no requiere Opus */}
    for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3_000_000})).supported)return true;}catch{/* otro códec */}
    return false;
  });
  test.skip(!supports,'El navegador no ofrece VP8/VP9 para esta resolución.');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog',{name:'Exportar video'}).getByRole('status')).toContainText('Exportación cancelada');
  await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await page.locator('.timeline-clip.image').click();await expect(page.locator('.timeline-clip.image')).toHaveClass(/is-selected/);
});

for(const action of ['cancelar','esperar'] as const){
 test(`una consulta de códec bloqueada permite ${action} sin bloquear el editor`,async({page,browserName})=>{
  test.skip(browserName!=='chromium','La simulación de consulta bloqueada se ejecuta en Chromium.');test.setTimeout(45_000);
  await page.addInitScript(()=>{
   Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});
   if(typeof VideoEncoder!=='undefined')Object.defineProperty(VideoEncoder,'isConfigSupported',{configurable:true,value:()=>{(window as unknown as {codecQueryStarted:boolean}).codecQueryStarted=true;return new Promise(()=>{});}});
  });
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  test.skip(!(await page.evaluate(()=>typeof VideoEncoder!=='undefined')),'No existe VideoEncoder.');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await page.waitForFunction(()=>(window as unknown as {codecQueryStarted:boolean}).codecQueryStarted===true,undefined,{timeout:10_000});
  if(action==='cancelar'){await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog',{name:'Exportar video'}).getByRole('status')).toContainText('Exportación cancelada');}
  else await expect(page.getByRole('dialog',{name:'Exportar video'}).getByRole('status')).toContainText('consulta de VP9 tardó demasiado',{timeout:20_000});
  await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await page.getByRole('textbox',{name:'Nombre del proyecto'}).fill(`Editor tras ${action}`);await expect(page.locator('.saved')).toContainText('Guardado');
 });
}

for(const action of ['cancelar','esperar'] as const){
 test(`una consulta Opus bloqueada permite ${action} sin reemplazar el proyecto`,async({page,browserName})=>{
  test.skip(browserName!=='chromium','La simulación de Opus bloqueado se ejecuta en Chromium.');test.setTimeout(60_000);
  await page.addInitScript(()=>{
   Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true});
   if(typeof AudioEncoder!=='undefined'){
    let calls=0;Object.defineProperty(AudioEncoder,'isConfigSupported',{configurable:true,value:(config:AudioEncoderConfig)=>{
     if(++calls===1)return Promise.resolve({supported:true,config});
     (window as unknown as {opusQueryStarted:boolean}).opusQueryStarted=true;return new Promise(()=>{});
    }});
   }
  });
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  test.skip(!(await page.evaluate(()=>typeof VideoEncoder!=='undefined'&&typeof AudioEncoder!=='undefined')),'No existen los codificadores.');
  await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/tono.wav');
  await expect(page.getByRole('status')).toContainText('listo para usar');await page.getByRole('button',{name:'Audio',exact:true}).first().click();
  await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).click();await expect(page.locator('.timeline-clip.audio')).toHaveCount(1);
  await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();
  await page.waitForFunction(()=>(window as unknown as {opusQueryStarted:boolean}).opusQueryStarted===true,undefined,{timeout:20_000});
  if(action==='cancelar'){await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog',{name:'Exportar video'}).getByRole('status')).toContainText('Exportación cancelada');}
  else await expect(page.getByRole('dialog',{name:'Exportar video'}).getByRole('status')).toContainText('consulta de Opus tardó demasiado',{timeout:20_000});
  await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await page.getByRole('button',{name:'Cancelar',exact:true}).click();
  await expect(page.locator('.timeline-clip.audio')).toHaveCount(1);await expect(page.locator('.saved')).toContainText('Guardado');
 });
}

for(const phase of ['selector','escritura'] as const)test(`cancelar durante ${phase} no inicia una exportación tardía`,async({page,browserName})=>{
 test.skip(browserName!=='chromium','Selector y escritura demorados simulados en Chromium.');
 await page.addInitScript((phase)=>{const state=window as any;state.streamAborted=false;state.writableCreated=false;state.exportWrites=0;const stream={write:async()=>{state.exportWrites++;},close:async()=>{},abort:async()=>{state.streamAborted=true;}};const handle={createWritable:()=>{state.writableCreated=true;if(phase==='escritura')return new Promise(resolve=>{state.releaseFile=()=>resolve(stream);});return Promise.resolve(stream);}};Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:()=>{state.pickerStarted=true;if(phase==='selector')return new Promise(resolve=>{state.releaseFile=()=>resolve(handle);});return Promise.resolve(handle);}});},phase);
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('png');await page.getByRole('button',{name:'Exportar PNG'}).click();await expect.poll(()=>page.evaluate((phase)=>phase==='selector'?(window as any).pickerStarted:(window as any).writableCreated,phase)).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada');await expect(page.getByRole('button',{name:'Exportar PNG'})).toBeEnabled();await page.evaluate(()=>(window as any).releaseFile());if(phase==='escritura')await expect.poll(()=>page.evaluate(()=>(window as any).streamAborted)).toBe(true);else await expect.poll(()=>page.evaluate(()=>(window as any).writableCreated)).toBe(false);await expect.poll(()=>page.evaluate(()=>(window as any).exportWrites)).toBe(0);
});

for(const phase of ['write','close'] as const)test(`cancelar PNG no queda esperando ${phase} bloqueado`,async({page,browserName})=>{
 test.skip(browserName!=='chromium','Escritura directa bloqueada simulada en Chromium.');
 await page.addInitScript((phase)=>{const state=window as any;state.closed=false;state.abortCalled=false;const block=()=>new Promise(resolve=>{state.ioStarted=true;state.releaseIo=resolve;});const stream={write:()=>phase==='write'?block():Promise.resolve(),close:()=>{state.closed=true;return phase==='close'?block():Promise.resolve();},abort:()=>{state.abortCalled=true;return new Promise(()=>{});}};Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({createWritable:async()=>stream})});},phase);
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('png');await page.getByRole('button',{name:'Exportar PNG'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).ioStarted),{timeout:20000}).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada',{timeout:8000});await expect(page.getByRole('button',{name:'Exportar PNG'})).toBeEnabled();await expect.poll(()=>page.evaluate(()=>(window as any).abortCalled)).toBe(true);await page.evaluate(()=>(window as any).releaseIo());if(phase==='write')await expect.poll(()=>page.evaluate(()=>(window as any).closed)).toBe(false);
});

test('cancelar WAV no queda esperando la escritura directa bloqueada',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Escritura WAV bloqueada simulada en Chromium.');
 await page.addInitScript(()=>{const state=window as any;state.closed=false;state.abortCalled=false;const stream={write:()=>new Promise(resolve=>{state.ioStarted=true;state.releaseIo=resolve;}),close:async()=>{state.closed=true;},abort:()=>{state.abortCalled=true;return new Promise(()=>{});}};Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({createWritable:async()=>stream})});});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/tono.wav');await page.getByRole('button',{name:'Audio',exact:true}).first().click();await page.getByRole('button',{name:'Añadir tono.wav',exact:true}).click();await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('wav');await page.getByRole('button',{name:'Exportar WAV'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).ioStarted),{timeout:20000}).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada',{timeout:8000});await expect(page.getByRole('button',{name:'Exportar WAV'})).toBeEnabled();await expect.poll(()=>page.evaluate(()=>(window as any).abortCalled)).toBe(true);await page.evaluate(()=>(window as any).releaseIo());await expect.poll(()=>page.evaluate(()=>(window as any).closed)).toBe(false);
});

test('PNG de escritura directa se completa y cierra una sola vez',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Escritura PNG simulada en Chromium.');
 await page.addInitScript(()=>{const state=window as any;state.chunks=[];state.closes=0;state.aborts=0;Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({createWritable:async()=>({write:async(blob:Blob)=>{state.chunks.push(blob);},close:async()=>{state.closes++;},abort:async()=>{state.aborts++;}})})});});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('png');await page.getByRole('button',{name:'Exportar PNG'}).click();await expect(page.getByRole('dialog')).toHaveCount(0,{timeout:20000});const result=await page.evaluate(async()=>{const state=window as any,blob=new Blob(state.chunks),bytes=new Uint8Array(await blob.slice(0,8).arrayBuffer());return {header:Array.from(bytes),length:blob.size,closes:state.closes,aborts:state.aborts};});expect(result.header).toEqual([137,80,78,71,13,10,26,10]);expect(result.length).toBeGreaterThan(100);expect(result.closes).toBe(1);expect(result.aborts).toBe(0);
});

test('cancelar WebM no queda esperando la escritura directa bloqueada',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Escritura WebM bloqueada simulada en Chromium.');test.setTimeout(90000);
 await page.addInitScript(()=>{const state=window as any;state.closed=false;state.abortCalled=false;const stream={write:()=>new Promise(resolve=>{state.ioStarted=true;state.releaseIo=resolve;}),close:async()=>{state.closed=true;},abort:()=>{state.abortCalled=true;return new Promise(()=>{});}};Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({createWritable:async()=>stream})});});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).ioStarted),{timeout:30000}).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada',{timeout:12000});await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await expect.poll(()=>page.evaluate(()=>(window as any).abortCalled)).toBe(true);await page.evaluate(()=>(window as any).releaseIo());await expect.poll(()=>page.evaluate(()=>(window as any).closed)).toBe(false);
});

test('cancelar WebM no espera indefinidamente un cierre de archivo bloqueado',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Cierre WebM bloqueado simulado en Chromium.');test.setTimeout(90000);
 await page.addInitScript(()=>{const state=window as any;state.abortCalled=false;const stream={write:async()=>{},close:()=>new Promise(resolve=>{state.ioStarted=true;state.releaseIo=resolve;}),abort:()=>{state.abortCalled=true;return new Promise(()=>{});}};Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({createWritable:async()=>stream})});});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Exportar solo un intervalo').check();await page.getByLabel('Inicio de exportación').fill('0');await page.getByLabel('Fin de exportación').fill('0.2');await page.getByRole('button',{name:'Exportar WebM'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).ioStarted),{timeout:45000}).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada',{timeout:12000});await expect(page.getByRole('dialog').getByRole('status')).toContainText('podría haberse guardado');await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await expect.poll(()=>page.evaluate(()=>(window as any).abortCalled)).toBe(true);await page.evaluate(()=>(window as any).releaseIo());
});

test('WebM de escritura directa termina y el resultado se puede abrir',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Escritura WebM simulada en Chromium.');test.setTimeout(90000);
 await page.addInitScript(()=>{const state=window as any;state.writes=[];state.closes=0;state.aborts=0;Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async()=>({createWritable:async()=>({write:async(chunk:{position:number;data:Uint8Array})=>{state.writes.push({position:chunk.position,data:Array.from(chunk.data)});},close:async()=>{state.closes++;},abort:async()=>{state.aborts++;}})})});});
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Exportar solo un intervalo').check();await page.getByLabel('Inicio de exportación').fill('0');await page.getByLabel('Fin de exportación').fill('0.2');await page.getByRole('button',{name:'Exportar WebM'}).click();await expect(page.getByRole('dialog')).toHaveCount(0,{timeout:45000});const result=await page.evaluate(async()=>{const state=window as any,length=Math.max(...state.writes.map((w:any)=>w.position+w.data.length)),bytes=new Uint8Array(length);for(const w of state.writes)bytes.set(w.data,w.position);const url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));try{const v=document.createElement('video');v.src=url;await new Promise<void>((ok,no)=>{v.onloadedmetadata=()=>ok();v.onerror=()=>no(Error('No se pudo abrir el WebM'));});return {header:Array.from(bytes.slice(0,4)),width:v.videoWidth,duration:v.duration,closes:state.closes,aborts:state.aborts};}finally{URL.revokeObjectURL(url);}});expect(result.header).toEqual([26,69,223,163]);expect(result.width).toBe(1280);expect(result.duration).toBeGreaterThan(.1);expect(result.closes).toBe(1);expect(result.aborts).toBe(0);
});

test('cancelar WebM durante la decodificación de imagen libera el bitmap tardío',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Decodificación demorada simulada en Chromium.');test.setTimeout(60000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined}));await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.evaluate(()=>{const original=window.createImageBitmap;(window as any).bitmapClosed=false;window.createImageBitmap=((source:ImageBitmapSource)=>new Promise<ImageBitmap>(resolve=>{(window as any).decodeStarted=true;(window as any).releaseDecode=async()=>{const bitmap=await original(source);const close=bitmap.close.bind(bitmap);bitmap.close=()=>{(window as any).bitmapClosed=true;close();};resolve(bitmap);};})) as typeof createImageBitmap;});await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).decodeStarted),{timeout:20000}).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada',{timeout:8000});await page.evaluate(()=>(window as any).releaseDecode());await expect.poll(()=>page.evaluate(()=>(window as any).bitmapClosed)).toBe(true);await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();
});

test('cancelar WebM durante la lectura del medio no espera la respuesta tardía',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Lectura demorada simulada en Chromium.');test.setTimeout(60000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined}));await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.locator('input[type=file]').first().setInputFiles('tests/fixtures/sync-flash.webm');await page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true}).click();await expect(page.locator('.timeline-clip.video')).toHaveCount(1);
 await page.evaluate(()=>{const original=Blob.prototype.stream;Blob.prototype.stream=function(){const blob=this;return new ReadableStream({start(controller){(window as any).readStarted=true;(window as any).releaseRead=async()=>{try{const reader=original.call(blob).getReader(),part=await reader.read();if(!part.done)controller.enqueue(part.value);controller.close();}catch{/* ya cancelado */}};}});};});await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByRole('button',{name:'Exportar WebM'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).readStarted),{timeout:25000}).toBe(true);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada',{timeout:8000});await page.evaluate(()=>(window as any).releaseRead());await expect(page.getByRole('button',{name:'Exportar WebM'})).toBeEnabled();await expect(page.locator('.timeline-clip.video')).toHaveCount(1);
});

test('ignora el doble inicio de exportación antes de actualizar la interfaz',async({page,browserName})=>{
 test.skip(browserName!=='chromium','Selector duplicado simulado en Chromium.');await page.addInitScript(()=>{const state=window as any;state.pickerCalls=0;state.releases=[];state.lateWritable=false;Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:()=>{state.pickerCalls++;return new Promise(resolve=>{state.releases.push(resolve);});}});});await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Formato').selectOption('png');await page.evaluate(()=>{const button=Array.from(document.querySelectorAll('button')).find(b=>b.textContent?.trim()==='Exportar PNG')!;button.click();button.click();});await expect.poll(()=>page.evaluate(()=>(window as any).pickerCalls)).toBe(1);await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('dialog').getByRole('status')).toContainText('Exportación cancelada');await expect(page.getByRole('button',{name:'Exportar PNG'})).toBeEnabled();await page.getByRole('button',{name:'Exportar PNG'}).click();await expect.poll(()=>page.evaluate(()=>(window as any).pickerCalls)).toBe(2);await page.evaluate(()=>(window as any).releases[0]({createWritable:async()=>{(window as any).lateWritable=true;return {};}}));await expect.poll(()=>page.evaluate(()=>(window as any).lateWritable)).toBe(false);await expect(page.getByRole('button',{name:'Cancelar exportación'})).toBeVisible();await page.getByRole('button',{name:'Cancelar exportación'}).click();await expect(page.getByRole('button',{name:'Exportar PNG'})).toBeEnabled();
});
