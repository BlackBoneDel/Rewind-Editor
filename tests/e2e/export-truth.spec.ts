import {expect,test} from '@playwright/test';
import {ALL_FORMATS,BlobSource,EncodedPacketSink,Input} from 'mediabunny';
import {readFile} from 'node:fs/promises';

for(const fps of [24,25,30,50,60])test(`WebM: ${fps} fps y 1280 × 720 corresponden a los fotogramas exportados`,async({page,browserName})=>{
 test.skip(browserName!=='chromium','La inspección binaria de todos los FPS se hace en Chromium.');test.setTimeout(120000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await page.goto('/');
 await page.getByLabel('Fotogramas por segundo').selectOption(String(fps));await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');
 await page.getByRole('button',{name:'Texto',exact:true}).first().click();await page.getByRole('button',{name:'Añadir texto',exact:false}).click();await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('1');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await expect(page.getByRole('dialog')).toContainText(`${fps} fps`);await page.getByLabel('Resolución',{exact:true}).selectOption('720');await expect(page.getByLabel('Resolución',{exact:true}).locator('option:checked')).toContainText('1280 × 720');
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const bytes=await readFile((await download.path())!);
 const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});try{const track=await input.getPrimaryVideoTrack();expect(track).not.toBeNull();expect(await track!.getCodedWidth()).toBe(1280);expect(await track!.getCodedHeight()).toBe(720);const stats=await track!.computePacketStats();expect(stats.packetCount).toBe(fps);expect(stats.averagePacketRate).toBeCloseTo(fps,0);const times:number[]=[];for await(const packet of new EncodedPacketSink(track!).packets())times.push(packet.timestamp);times.sort((a,b)=>a-b);expect(times).toHaveLength(fps);for(let i=0;i<fps;i++)expect(Math.abs(times[i]-i/fps)).toBeLessThan(.002);expect(await input.computeDuration()).toBeCloseTo(1,2);}finally{input.dispose();}
});

for(const height of [1080,2160])test(`resolución WebM ${height}p coincide con dimensiones codificadas`,async({page,browserName})=>{
 test.skip(browserName!=='chromium','Se inspecciona el archivo en Chromium.');test.skip(height===2160&&process.env.REWIND_TEST_4K!=='1','Prueba 4K optativa por coste de memoria.');test.setTimeout(180000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));await page.goto('/');await page.getByLabel('Fotogramas por segundo').selectOption('24');await page.getByRole('button',{name:'Crear proyecto'}).click();await expect(page.locator('.saved')).toContainText('Guardado');
 await page.getByRole('button',{name:'Texto',exact:true}).first().click();await page.getByRole('button',{name:'Añadir texto',exact:false}).click();await page.getByLabel('Contenido del texto').fill('RESOLUCIÓN REAL');await page.locator('label').filter({hasText:'Duración'}).first().locator('input').fill('0.25');
 await page.getByRole('button',{name:'Exportar',exact:true}).click();await page.getByLabel('Resolución',{exact:true}).selectOption(String(height));await expect(page.getByLabel('Resolución',{exact:true}).locator('option:checked')).toContainText(`${height===1080?1920:3840} × ${height}`);
 const supported=await page.evaluate(async h=>{if(typeof VideoEncoder==='undefined')return false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:h*16/9,height:h,framerate:24,bitrate:3000000})).supported)return true;}catch{}return false;},height);test.skip(!supported,'El codificador de este navegador no admite esta resolución.');
 const [download]=await Promise.all([page.waitForEvent('download',{timeout:150000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);const bytes=await readFile((await download.path())!);expect(bytes.length).toBeGreaterThan(1000);
 const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});try{const track=await input.getPrimaryVideoTrack();expect(await track!.getCodedWidth()).toBe(height===1080?1920:3840);expect(await track!.getCodedHeight()).toBe(height);expect((await track!.computePacketStats()).packetCount).toBe(6);}finally{input.dispose();}
});
