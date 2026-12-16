import {test,expect} from '@playwright/test';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';

test('compara el audio exportado de WebKit con un decodificador independiente',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Diagnóstico específico de WebKit en CI.');
  const ffmpegPath=resolve('node_modules/@ffmpeg-installer/linux-x64/ffmpeg');
  test.skip(!existsSync(ffmpegPath),'FFmpeg independiente no instalado para este trabajo.');test.setTimeout(120_000);
  await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const supported=await page.evaluate(async()=>typeof VideoEncoder!=='undefined' && typeof AudioEncoder!=='undefined' && (await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000})).supported);
  test.skip(!supported,'No se anuncia Opus.');
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/sync-flash.webm'));
  await expect(page.getByRole('button',{name:'Añadir sync-flash.webm',exact:true})).toBeVisible();
  const [json]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  const project=JSON.parse(await readFile((await json.path())!,'utf8'));const asset=project.assets.find((a:{name:string})=>a.name==='sync-flash.webm');
  project.assets=[asset];project.clips=[{id:'sync',assetId:asset.id,kind:'video',trackId:'video-1',start:.5,duration:2,offset:.5,name:'sync',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1}];
  await page.locator('input[accept^=".json"]').setInputFiles({name:'sync.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});await expect(page.getByRole('status')).toContainText('Proyecto abierto');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();const [download]=await Promise.all([page.waitForEvent('download',{timeout:90_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const path=(await download.path())!,bytes=await readFile(path);
  const ffmpeg=spawnSync(ffmpegPath,['-v','error','-i',path,'-map','0:a:0','-ac','1','-ar','48000','-f','f32le','pipe:1'],{maxBuffer:16*1024*1024});
  expect(ffmpeg.status,ffmpeg.error?.message ?? ffmpeg.stderr?.toString() ?? 'No se ejecutó FFmpeg').toBe(0);
  function onset(samples:Float32Array,rate:number){const size=Math.round(rate*.005);for(let pos=0;pos+size<=samples.length;pos+=size){let power=0;for(let i=pos;i<pos+size;i++)power+=samples[i]*samples[i];if(Math.sqrt(power/size)>.15)return pos/rate;}return null;}
  const data=new Float32Array(ffmpeg.stdout.length/4);for(let i=0;i<data.length;i++)data[i]=ffmpeg.stdout.readFloatLE(i*4);
  const native=await page.evaluate(async base64=>{const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),ctx=new AudioContext();try{const b=await ctx.decodeAudioData(raw.buffer),x=b.getChannelData(0),rate=b.sampleRate,size=Math.round(rate*.005);for(let pos=0;pos+size<=x.length;pos+=size){let power=0;for(let i=pos;i<pos+size;i++)power+=x[i]*x[i];if(Math.sqrt(power/size)>.15)return {onset:pos/rate,rate,length:b.duration};}return {onset:null,rate,length:b.duration};}finally{await ctx.close();}},bytes.toString('base64'));
  console.log('WEBKIT_AUDIO_DIAGNOSTIC '+JSON.stringify({ffmpeg:{onset:onset(data,48000),length:data.length/48000},native,expected:1}));
});
