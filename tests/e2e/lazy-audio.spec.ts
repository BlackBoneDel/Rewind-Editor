import {expect,test} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';

test('mezcla clips diferidos, solapados y separados sin perder audio',async({page,browserName})=>{
 test.skip(browserName!=='chromium','La medición de audio de este caso se realiza en Chromium.');test.setTimeout(120_000);
 await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
 await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
 await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono.wav'));
 await page.getByRole('button',{name:'Audio',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir tono.wav',exact:true})).toBeVisible();
 const [file]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
 const p=JSON.parse(await readFile((await file.path())!,'utf8'));const audio=p.assets.find((a:{name:string})=>a.name==='tono.wav');expect(audio).toBeTruthy();
 const image=p.clips.find((c:{kind:string})=>c.kind==='image');image.duration=3;p.clips=[image];
 const clip=(id:string,start:number,duration:number,offset:number,volume:number)=>({id,assetId:audio.id,kind:'audio',trackId:'audio-1',start,duration,offset,name:id,x:0,y:0,scale:1,rotation:0,opacity:1,volume});
 p.clips.push(clip('uno',.4,.6,.2,.5),clip('dos',.8,.7,.2,.5),clip('tres',2.2,.5,.1,.5));
 await page.locator('input[accept^=".json"]').setInputFiles({name:'audio.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(p))});await expect(page.getByRole('status').getByText('Proyecto abierto',{exact:false})).toBeVisible();
 await page.getByRole('button',{name:'Exportar',exact:true}).click();const [download]=await Promise.all([page.waitForEvent('download',{timeout:90000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
 const base64=(await readFile((await download.path())!)).toString('base64');
 const rms=await page.evaluate(async base64=>{const data=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));const context=new AudioContext();try{const decoded=await context.decodeAudioData(data.buffer);const samples=decoded.getChannelData(0),rate=decoded.sampleRate;return [.1,.6,.85,1.2,1.75,2.35].map(time=>{let power=0;const from=Math.floor(time*rate),to=Math.floor((time+.08)*rate);for(let i=from;i<to;i++)power+=samples[i]*samples[i];return Math.sqrt(power/(to-from));});}finally{await context.close();}},base64);
 expect(rms[0]).toBeLessThan(.003);expect(rms[1]).toBeGreaterThan(.02);expect(rms[2]).toBeGreaterThan(rms[1]*1.7);expect(rms[3]).toBeGreaterThan(.02);expect(rms[4]).toBeLessThan(.003);expect(rms[5]).toBeGreaterThan(.02);
});
