import { test, expect, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { ALL_FORMATS, BlobSource, Input } from 'mediabunny';
import {decodeIndependentAudio,tone,independentBrightness} from './helpers/independent-audio';

async function supportsOutput(page:Page){return page.evaluate(async()=>{
  if(typeof VideoEncoder==='undefined'||typeof AudioEncoder==='undefined')return false;
  let video=false;for(const codec of ['vp09.00.10.08','vp8'])try{if((await VideoEncoder.isConfigSupported({codec,width:1280,height:720,framerate:30,bitrate:3000000})).supported)video=true;}catch{/* siguiente */}
  return video&&!!(await AudioEncoder.isConfigSupported({codec:'opus',numberOfChannels:2,sampleRate:48000,bitrate:128000})).supported;
});}
async function exportAndMeasure(page:Page,hz:number,browserName:string){
  await page.getByRole('button',{name:'Exportar',exact:true}).click();
  let download;
  try{[download]=await Promise.all([page.waitForEvent('download',{timeout:30_000}),page.getByRole('button',{name:'Exportar WebM'}).click()]);}
  catch(error){const notice=await page.locator('.modal-notice').innerText().catch(()=>'(sin aviso de error)');throw new Error(`La exportación no produjo descarga: ${notice}`,{cause:error});}
  const exportPath=(await download.path())!;const bytes=await readFile(exportPath);
  const independent=browserName==='webkit'?decodeIndependentAudio(exportPath):null;const independentTone=independent?tone(independent.samples,independent.rate,hz):undefined;const input=new Input({source:new BlobSource(new Blob([bytes])),formats:ALL_FORMATS});
  try{expect(await input.getPrimaryVideoTrack()).not.toBeNull();expect(await input.getPrimaryAudioTrack()).not.toBeNull();}finally{input.dispose();}
  if(independentTone!==undefined)return {brightness:independentBrightness(exportPath,.5),tone:independentTone};
  return page.evaluate(async({base64,hz})=>{
    const bytes=Uint8Array.from(atob(base64),c=>c.charCodeAt(0));const url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'}));
    try{const video=document.createElement('video');video.muted=true;video.src=url;await new Promise<void>((ok,fail)=>{video.onloadeddata=()=>ok();video.onerror=()=>fail(new Error('Video inválido'));});
      if(Math.abs(video.currentTime-.5)>.001)await new Promise<void>((ok,fail)=>{video.onseeked=()=>ok();video.onerror=()=>fail(new Error('No se pudo buscar'));video.currentTime=.5;});
      const canvas=document.createElement('canvas');canvas.width=32;canvas.height=18;const ctx=canvas.getContext('2d')!;ctx.drawImage(video,0,0,32,18);const pixels=ctx.getImageData(0,0,32,18).data;let brightness=0;for(let i=0;i<pixels.length;i+=4)brightness+=pixels[i]+pixels[i+1]+pixels[i+2];brightness/=pixels.length/4*3;
      const audio=new AudioContext();try{const b=await audio.decodeAudioData(bytes.buffer.slice(0)),samples=b.getChannelData(0),rate=b.sampleRate;let sin=0,cos=0;const from=Math.floor(.2*rate),to=Math.floor(.8*rate);for(let i=from;i<to;i++){const phase=2*Math.PI*hz*i/rate;sin+=samples[i]*Math.sin(phase);cos+=samples[i]*Math.cos(phase);}return {brightness,tone:2*Math.hypot(sin,cos)/(to-from)};}finally{await audio.close();}
    }finally{URL.revokeObjectURL(url);}
  },{base64:bytes.toString('base64'),hz});
}
for(const f of [
  {file:'h264-aac.mp4',mime:'video/mp4; codecs="avc1.42E01E, mp4a.40.2"'},
  {file:'vp9-vorbis.webm',mime:'video/webm; codecs="vp9,vorbis"'},
]) test(`importa ${f.file} y exporta imagen y audio`,async({page,browserName})=>{
  test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const inputSupported=await page.evaluate(mime=>!!document.createElement('video').canPlayType(mime),f.mime);
  test.skip(!inputSupported||!(await supportsOutput(page)),'El navegador no anuncia los códecs necesarios.');
  page.once('dialog',dialog=>dialog.accept());await page.getByRole('button',{name:'Vaciar proyecto actual'}).click();
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures',f.file));
  await expect(page.getByRole('button',{name:`Añadir ${f.file}`,exact:true})).toBeVisible();
  await page.getByRole('button',{name:`Añadir ${f.file}`,exact:true}).click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  const result=await exportAndMeasure(page,440,browserName);expect(result.brightness).toBeGreaterThan(10);expect(result.tone).toBeGreaterThan(.025);
});

test('importa MP3 a 44,1 kHz y conserva el tono tras exportar',async({page,browserName})=>{
  test.setTimeout(120_000);await page.addInitScript(()=>Object.defineProperty(window,'showSaveFilePicker',{value:undefined,configurable:true}));
  await page.goto('/?project=legacy');await expect(page.locator('.saved')).toContainText('Guardado');
  const source=await page.evaluate(()=>!!document.createElement('audio').canPlayType('audio/mpeg'));test.skip(!source||!(await supportsOutput(page)),'El navegador no anuncia los códecs necesarios.');
  await page.locator('input[type=file]').first().setInputFiles(resolve('tests/fixtures/tono-44100.mp3'));
  await page.getByRole('button',{name:'Audio',exact:true}).first().click();await expect(page.getByRole('button',{name:'Añadir tono-44100.mp3',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Añadir tono-44100.mp3',exact:true}).click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  await page.locator('.timeline-clip.image').click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  await page.locator('.timeline-clip.text').click();await page.locator('label').filter({hasText:'Duración'}).locator('input').fill('1');
  const result=await exportAndMeasure(page,660,browserName);expect(result.brightness).toBeGreaterThan(10);expect(result.tone).toBeGreaterThan(.025);
});
