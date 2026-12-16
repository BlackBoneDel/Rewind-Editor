import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { decodeIndependentAudio, decodeIndependentStereo, tone } from './helpers/independent-audio';

// El archivo tiene tono de 440 Hz, un hueco de aproximadamente 1 a 2 s y luego más tono.
for (const scenario of [
  { name:'completo', start:0, offset:0, duration:3.5 },
  { name:'recortado', start:0, offset:.5, duration:2.7 },
  { name:'recortado y desplazado', start:.4, offset:.5, duration:2.7 },
]) test(`conserva tono y hueco Vorbis al exportar: ${scenario.name}`, async ({page,browserName}) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy'); await expect(page.locator('.saved')).toContainText('Guardado');
  const supported = await page.evaluate(async () => {
    if (!document.createElement('video').canPlayType('video/webm; codecs="vp9,vorbis"') || typeof AudioEncoder === 'undefined' || typeof VideoEncoder === 'undefined') return false;
    try {
      const audio=await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});
      let video=false; for (const codec of ['vp09.00.10.08','vp8']) try { if ((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported) video=true; } catch { /* siguiente */ }
      return !!audio.supported && video;
    } catch { return false; }
  });
  test.skip(!supported,'El navegador no anuncia los códecs requeridos.');
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/vorbis-gap.webm'));
  await expect(page.getByRole('button',{name:'Añadir vorbis-gap.webm',exact:true})).toBeVisible();
  const [json] = await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Descargar proyecto JSON'}).click()]);
  const project=JSON.parse(await readFile((await json.path())!,'utf8'));
  const asset=project.assets.find((a:{name:string})=>a.name==='vorbis-gap.webm');
  project.assets=[asset]; project.clips=[{id:'vorbis',assetId:asset.id,kind:'video',trackId:'video-1',start:scenario.start,duration:scenario.duration,offset:scenario.offset,name:'vorbis',x:0,y:0,scale:1,rotation:0,opacity:1,volume:1}];
  await page.locator('input[accept^=".json"]').setInputFiles({name:'vorbis.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
  await expect(page.getByRole('status')).toContainText('Proyecto abierto');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:90_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const path=(await download.path())!, times=[.6,1.5,2.5].map(t=>scenario.start+t-scenario.offset);
  let levels:number[];
  if (browserName==='webkit') {
    const {samples,rate}=decodeIndependentAudio(path);
    levels=times.map(t=>{let power=0;const start=Math.floor(t*rate), count=Math.floor(.1*rate);for(let i=start;i<start+count;i++)power+=samples[i]*samples[i];return Math.sqrt(power/count);});
  } else {
    const bytes=await readFile(path);
    levels=await page.evaluate(async ({base64,times}) => {
      const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)), audio=new AudioContext();
      try { const buffer=await audio.decodeAudioData(raw.buffer), samples=buffer.getChannelData(0),rate=buffer.sampleRate;
        return times.map(t=>{let power=0;const start=Math.floor(t*rate),count=Math.floor(.1*rate);for(let i=start;i<start+count;i++)power+=samples[i]*samples[i];return Math.sqrt(power/count);});
      } finally { await audio.close(); }
    },{base64:bytes.toString('base64'),times});
  }
  console.log('Vorbis RMS',scenario.name,times,levels);
  expect(levels[0]).toBeGreaterThan(.04); expect(levels[1]).toBeLessThan(.01); expect(levels[2]).toBeGreaterThan(.04);
});

test('mantiene separados los canales estéreo Vorbis',async({page,browserName})=>{
  test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const supported=await page.evaluate(async()=>{
    if(!document.createElement('video').canPlayType('video/webm; codecs="vp9,vorbis"')||typeof AudioEncoder==='undefined'||typeof VideoEncoder==='undefined')return false;
    try{const audio=await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000});let video=false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)video=true;}catch{/* siguiente */}return !!audio.supported&&video;}catch{return false;}
  });test.skip(!supported,'El navegador no anuncia los códecs requeridos.');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/vorbis-stereo.webm'));
  await page.getByRole('button',{name:'Añadir vorbis-stereo.webm',exact:true}).click();
  await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:90_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);
  const path=(await download.path())!;let levels:number[];
  if(browserName==='webkit'){
    const {channels,rate}=decodeIndependentStereo(path);
    levels=[tone(channels[0],rate,440),tone(channels[0],rate,880),tone(channels[1],rate,440),tone(channels[1],rate,880)];
  }else{
    const bytes=await readFile(path);levels=await page.evaluate(async base64=>{
      const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0)),context=new AudioContext();
      try{const audio=await context.decodeAudioData(raw.buffer);if(audio.numberOfChannels!==2)throw new Error(`Canales inesperados: ${audio.numberOfChannels}`);
        const strength=(data:Float32Array,hz:number)=>{let s=0,c=0;const from=Math.floor(.2*audio.sampleRate),to=Math.floor(.8*audio.sampleRate);for(let i=from;i<to;i++){const p=2*Math.PI*hz*i/audio.sampleRate;s+=data[i]*Math.sin(p);c+=data[i]*Math.cos(p);}return 2*Math.hypot(s,c)/(to-from);};
        return [strength(audio.getChannelData(0),440),strength(audio.getChannelData(0),880),strength(audio.getChannelData(1),440),strength(audio.getChannelData(1),880)];
      }finally{await context.close();}
    },bytes.toString('base64'));
  }
  console.log('Vorbis estéreo L440/L880/R440/R880:',levels);
  expect(levels[0]).toBeGreaterThan(.07);expect(levels[3]).toBeGreaterThan(.07);
  expect(levels[1]).toBeLessThan(.025);expect(levels[2]).toBeLessThan(.025);
});
