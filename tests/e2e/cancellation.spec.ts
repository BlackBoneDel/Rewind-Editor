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
